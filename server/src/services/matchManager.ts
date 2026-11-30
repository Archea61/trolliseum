import { prisma } from '../prisma';
import { calculateElo } from './eloService';
import { Server as SocketIOServer } from 'socket.io';

/**
 * In-memory map of active turn timers.
 * Key: matchId, Value: NodeJS.Timeout handle.
 */
const turnTimers = new Map<string, NodeJS.Timeout>();

/**
 * Starts (or restarts) the turn timer for a match.
 * When the timer fires, the current player loses by TIMEOUT.
 */
export function startTurnTimer(matchId: string, timePerTurnSeconds: number, io: SocketIOServer) {
  // Clear any existing timer for this match
  clearTurnTimer(matchId);

  const handle = setTimeout(async () => {
    turnTimers.delete(matchId);
    try { await handleTimeout(matchId, io); } catch (error) { console.error(`Turn timeout failed for ${matchId}:`, error); }
  }, timePerTurnSeconds * 1000);

  turnTimers.set(matchId, handle);
}

/** Clears the turn timer for a match (e.g. when a move is made). */
export function clearTurnTimer(matchId: string) {
  const existing = turnTimers.get(matchId);
  if (existing) {
    clearTimeout(existing);
    turnTimers.delete(matchId);
  }
}

/** Called when a player's turn expires. */
async function handleTimeout(matchId: string, io: SocketIOServer) {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match || match.status !== 'LIVE') return;

  // The player whose turn it was loses
  const loserId = match.currentTurnUserId;
  const winnerId = loserId === match.defenderId ? match.attackerId : match.defenderId;

  if (!winnerId) return; // should not happen in a LIVE match

  await finishMatch(matchId, winnerId, 'TIMEOUT', io);
}

/**
 * Finishes a match: sets winner, recalculates Elo, updates player profiles.
 */
export async function finishMatch(
  matchId: string,
  winnerId: string | null,
  winReason: 'VOTES' | 'TIMEOUT' | 'SURRENDER' | 'DRAW',
  io: SocketIOServer
) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: { defender: true, attacker: true },
  });
  if (!match || !match.attacker) return;

  const defender = match.defender;
  const attacker = match.attacker;

  // Determine scores
  let scoreDefender: number;
  if (winReason === 'DRAW' || winnerId === null) {
    scoreDefender = 0.5;
  } else {
    scoreDefender = winnerId === defender.id ? 1.0 : 0.0;
  }

  const elo = calculateElo(
    defender.eloRating,
    attacker.eloRating,
    scoreDefender,
    defender.matchesPlayed,
    attacker.matchesPlayed
  );

  // Determine win/loss/draw increments
  const isDraw = winReason === 'DRAW' || winnerId === null;
  const defenderWon = winnerId === defender.id;

  // Claim the transition exactly once, and apply ratings and statistics atomically.
  const finishedAt = new Date();
  const claimed = await prisma.$transaction(async (tx) => {
    const updated = await tx.match.updateMany({
      where: {
        id: matchId,
        status: { in: ['LIVE', 'VOTING'] },
        ...(winReason === 'TIMEOUT' ? { turnExpiresAt: { lte: finishedAt } } : {}),
      },
      data: {
      status: 'FINISHED',
      winnerId: isDraw ? null : winnerId,
      winReason,
      finishedAt,
      currentTurnUserId: null,
      turnExpiresAt: null,
      },
    });
    if (updated.count !== 1) return false;

    await tx.user.update({
    where: { id: defender.id },
    data: {
      eloRating: elo.newRatingA,
      matchesPlayed: { increment: 1 },
      wins: { increment: defenderWon ? 1 : 0 },
      losses: { increment: !isDraw && !defenderWon ? 1 : 0 },
      draws: { increment: isDraw ? 1 : 0 },
    },
    });

  // Update attacker stats
    await tx.user.update({
    where: { id: attacker.id },
    data: {
      eloRating: elo.newRatingB,
      matchesPlayed: { increment: 1 },
      wins: { increment: !isDraw && !defenderWon ? 1 : 0 },
      losses: { increment: defenderWon ? 1 : 0 },
      draws: { increment: isDraw ? 1 : 0 },
    },
    });
    return true;
  });
  if (!claimed) return;

  clearTurnTimer(matchId);

  // Broadcast match finished
  io.to(`match:${matchId}`).emit('match_finished', {
    matchId,
    winnerId: isDraw ? null : winnerId,
    winReason,
    eloChanges: {
      defender: { userId: defender.id, delta: elo.deltaA, newRating: elo.newRatingA },
      attacker: { userId: attacker.id, delta: elo.deltaB, newRating: elo.newRatingB },
    },
  });
}

/**
 * Starts a voting phase timer. After votingDurationSeconds the match finishes.
 */
export function startVotingTimer(matchId: string, votingDurationSeconds: number, io: SocketIOServer) {
  clearTurnTimer(matchId);

  const handle = setTimeout(async () => {
    turnTimers.delete(matchId);
    try { await resolveVoting(matchId, io); } catch (error) { console.error(`Voting resolution failed for ${matchId}:`, error); }
  }, votingDurationSeconds * 1000);

  turnTimers.set(matchId, handle);
}

/** Resolves voting: tallies weighted votes, determines winner, finishes match. */
async function resolveVoting(matchId: string, io: SocketIOServer) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: { votes: true },
  });
  if (!match || match.status !== 'VOTING') return;

  let defenderScore = 0;
  let attackerScore = 0;

  for (const vote of match.votes) {
    if (vote.votedForId === match.defenderId) {
      defenderScore += vote.weight;
    } else if (vote.votedForId === match.attackerId) {
      attackerScore += vote.weight;
    }
  }

  if (match.votes.length === 0 || Math.abs(defenderScore - attackerScore) < 0.001) {
    await finishMatch(matchId, null, 'DRAW', io);
  } else {
    const winnerId = defenderScore > attackerScore ? match.defenderId : match.attackerId!;
    await finishMatch(matchId, winnerId, 'VOTES', io);
  }
}
