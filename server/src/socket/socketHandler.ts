import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';
import { startTurnTimer, clearTurnTimer, finishMatch, startVotingTimer } from '../services/matchManager';
import { JWT_SECRET } from '../middleware/auth';

const matchMembers = new Map<string, Set<string>>();

/** Authenticate a socket connection via token in handshake query or auth */
function authenticateSocket(socket: Socket): string | null {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) return null;
  try {
    const payload = jwt.verify(token as string, JWT_SECRET);
    return typeof payload === 'object' && typeof payload.userId === 'string' ? payload.userId : null;
  } catch {
    return null;
  }
}

export function setupSocketHandlers(io: SocketIOServer) {
  io.on('connection', (socket: Socket) => {
    let userId = authenticateSocket(socket);
    socket.data.userId = userId;
    socket.use((packet, next) => {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      try {
        const payload = token ? jwt.verify(token as string, JWT_SECRET) : null;
        userId = payload && typeof payload === 'object' && typeof payload.userId === 'string' ? payload.userId : null;
        socket.data.userId = userId;
        next();
      } catch { userId = null; socket.data.userId = null; next(); }
    });
    console.log(`Socket connected: ${socket.id}, userId: ${userId || 'anonymous'}`);

    // --- join_match ---
    socket.on('join_match', async (payload: { matchId: string }) => {
      try {
      const { matchId } = payload || {};
      if (typeof matchId !== 'string' || matchId.length > 100) return socket.emit('error', { message: 'Invalid match id' });
      const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
      if (!match) return socket.emit('error', { message: 'Match not found' });
      const memberSet = matchMembers.get(matchId) ?? new Set<string>();
      memberSet.add(socket.id);
      matchMembers.set(matchId, memberSet);
      socket.join(`match:${matchId}`);
      io.to(`match:${matchId}`).emit('spectators_count', { matchId, count: memberSet.size });
      } catch (error) { console.error('join_match failed:', error); socket.emit('error', { message: 'Could not join match' }); }
    });

    // --- send_argument ---
    socket.on('send_argument', async ({ matchId, content }: { matchId: string; content: string }) => {
      if (!userId) return socket.emit('error', { message: 'Authentication required' });

      try {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) return socket.emit('error', { message: 'Match not found' });
      if (match.status !== 'LIVE') return socket.emit('error', { message: 'Match is not live' });
      if (match.currentTurnUserId !== userId) return socket.emit('error', { message: 'Not your turn' });
      const sender = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true, isMuted: true } });
      if (!sender || sender.isBanned || sender.isMuted) return socket.emit('error', { message: 'Account is restricted from match participation' });

      // Check timeout
      if (match.turnExpiresAt && new Date() > match.turnExpiresAt) {
        const winnerId = userId === match.defenderId ? match.attackerId : match.defenderId;
        if (winnerId) await finishMatch(matchId, winnerId, 'TIMEOUT', io);
        return socket.emit('error', { message: 'Turn has expired' });
      }

      // Determine which counter to increment
      const isDefender = userId === match.defenderId;
      const currentCount = isDefender ? match.defenderMessagesCount : match.attackerMessagesCount;
      const turnNumber = match.defenderMessagesCount + match.attackerMessagesCount + 1;

      if (currentCount >= match.maxMessagesPerPlayer) {
        return socket.emit('error', { message: 'You have used all your messages' });
      }

      if (typeof content !== 'string' || !content.trim() || content.trim().length > 2000) return socket.emit('error', { message: 'Argument must be 1-2000 characters' });

      // Update match counters and turn
      const newCount = currentCount + 1;
      const opponentId = isDefender ? match.attackerId : match.defenderId;
      const opponentCount = isDefender ? match.attackerMessagesCount : match.defenderMessagesCount;

      // Check if both players will have exhausted their messages
      const bothExhausted = newCount >= match.maxMessagesPerPlayer && opponentCount >= match.maxMessagesPerPlayer;
      // Check if only current player exhausted but opponent still has messages
      const opponentStillHasTurns = opponentCount < match.maxMessagesPerPlayer;

      let nextTurnUserId: string | null = null;
      let newStatus: 'LIVE' | 'VOTING' = 'LIVE';
      let turnExpiresAt: Date | null = null;

      if (bothExhausted) {
        // Both exhausted → voting phase
        newStatus = 'VOTING';
      } else if (newCount >= match.maxMessagesPerPlayer && opponentStillHasTurns) {
        // Current player done, opponent still has turns
        nextTurnUserId = opponentId;
        turnExpiresAt = new Date(Date.now() + match.timePerTurnSeconds * 1000);
      } else {
        // Normal turn switch
        nextTurnUserId = opponentId;
        turnExpiresAt = new Date(Date.now() + match.timePerTurnSeconds * 1000);
      }

      const updateData: any = {
        currentTurnUserId: nextTurnUserId,
        turnExpiresAt,
        status: newStatus,
      };
      if (isDefender) {
        updateData.defenderMessagesCount = newCount;
      } else {
        updateData.attackerMessagesCount = newCount;
      }

      const updatedMatch = await prisma.$transaction(async (tx) => {
        const changed = await tx.match.updateMany({ where: { id: matchId, status: 'LIVE', currentTurnUserId: userId, ...(match.turnExpiresAt ? { turnExpiresAt: { gt: new Date() } } : {}) }, data: updateData });
        if (changed.count !== 1) throw new Error('TURN_CONFLICT');
        const created = await tx.debateMessage.create({ data: { matchId, authorId: userId!, content: content.trim(), turnNumber }, include: { author: true } });
        const state = await tx.match.findUniqueOrThrow({ where: { id: matchId }, include: { defender: true, attacker: true, category: true } });
        return { created, state };
      });
      const message = updatedMatch.created;

      // Broadcast the new argument
      io.to(`match:${matchId}`).emit('new_argument', message);

      // Broadcast state update
      io.to(`match:${matchId}`).emit('match_state_updated', updatedMatch.state);

      if (newStatus === 'VOTING') {
        // Start voting timer (60 seconds for live modes, 300 for daily)
        const votingTime = match.mode === 'DAILY' ? 300 : 60;
        startVotingTimer(matchId, votingTime, io);
      } else if (nextTurnUserId) {
        // Restart turn timer for the next player
        startTurnTimer(matchId, match.timePerTurnSeconds, io);
      }
      } catch (error) { console.error('send_argument failed:', error); socket.emit('error', { message: error instanceof Error && error.message === 'TURN_CONFLICT' ? 'Turn has already changed' : 'Could not send argument' }); }
    });

    // --- cast_vote ---
    socket.on('cast_vote', async ({ matchId, votedForId }: { matchId: string; votedForId: string }) => {
      if (!userId) return socket.emit('error', { message: 'Authentication required' });

      try {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) return socket.emit('error', { message: 'Match not found' });
      if (match.status !== 'LIVE' && match.status !== 'VOTING') {
        return socket.emit('error', { message: 'Voting is not open' });
      }

      // Participants cannot vote
      if (userId === match.defenderId || userId === match.attackerId) {
        return socket.emit('error', { message: 'Match participants cannot vote' });
      }
      const voterStatus = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } });
      if (!voterStatus || voterStatus.isBanned) return socket.emit('error', { message: 'Account is banned' });

      // votedForId must be one of the participants
      if (votedForId !== match.defenderId && votedForId !== match.attackerId) {
        return socket.emit('error', { message: 'Invalid votedForId' });
      }

      // Calculate vote weight based on voter's Elo
      const voter = await prisma.user.findUnique({ where: { id: userId } });
      const weight = voter ? 1 + Math.max(0, (voter.eloRating - 1000) / 1000) : 1.0;

      // Upsert vote (allows re-voting)
      await prisma.vote.upsert({
        where: { matchId_voterId: { matchId, voterId: userId } },
        update: { votedForId, weight },
        create: { matchId, voterId: userId, votedForId, weight },
      });

      // Calculate vote percentages
      const votes = await prisma.vote.findMany({ where: { matchId } });
      let defenderTotal = 0;
      let attackerTotal = 0;
      for (const v of votes) {
        if (v.votedForId === match.defenderId) defenderTotal += v.weight;
        else attackerTotal += v.weight;
      }
      const total = defenderTotal + attackerTotal;

      io.to(`match:${matchId}`).emit('votes_updated', {
        matchId,
        defenderVotes: defenderTotal,
        attackerVotes: attackerTotal,
        defenderPercent: total > 0 ? Math.round((defenderTotal / total) * 100) : 50,
        attackerPercent: total > 0 ? Math.round((attackerTotal / total) * 100) : 50,
        totalVotes: votes.length,
      });
      } catch (error) { console.error('cast_vote failed:', error); socket.emit('error', { message: 'Could not cast vote' }); }
    });

    // --- send_spectator_message ---
    socket.on('send_spectator_message', async ({ matchId, content }: { matchId: string; content: string }) => {
      if (!userId) return socket.emit('error', { message: 'Authentication required' });
      if (!content || content.length > 300) {
        return socket.emit('error', { message: 'Message must be 1-300 characters' });
      }

      try {
      const sender = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } });
      if (!sender || sender.isBanned) return socket.emit('error', { message: 'Account is banned' });
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) return socket.emit('error', { message: 'Match not found' });
      if (match.status !== 'LIVE' && match.status !== 'VOTING') {
        return socket.emit('error', { message: 'Spectator chat only available during live/voting' });
      }

      const message = await prisma.spectatorChatMessage.create({
        data: { matchId, authorId: userId, content },
        include: { author: true },
      });

      io.to(`match:${matchId}`).emit('new_spectator_message', message);
      } catch (error) { console.error('send_spectator_message failed:', error); socket.emit('error', { message: 'Could not send message' }); }
    });

    // --- surrender ---
    socket.on('surrender', async ({ matchId }: { matchId: string }) => {
      if (!userId) return socket.emit('error', { message: 'Authentication required' });

      try {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) return socket.emit('error', { message: 'Match not found' });
      if (match.status !== 'LIVE') return socket.emit('error', { message: 'Match is not live' });
      if (userId !== match.defenderId && userId !== match.attackerId) {
        return socket.emit('error', { message: 'Only participants can surrender' });
      }

      const winnerId = userId === match.defenderId ? match.attackerId! : match.defenderId;
      await finishMatch(matchId, winnerId, 'SURRENDER', io);
      } catch (error) { console.error('surrender failed:', error); socket.emit('error', { message: 'Could not surrender' }); }
    });

    // --- disconnect ---
    socket.on('disconnecting', () => {
      for (const room of socket.rooms) {
        if (room.startsWith('match:')) {
          const matchId = room.replace('match:', '');
          const members = matchMembers.get(matchId);
          members?.delete(socket.id);
          const count = members?.size ?? 0;
          if (!count) matchMembers.delete(matchId);
          io.to(room).emit('spectators_count', { matchId, count });
        }
      }
    });
  });
}
