/**
 * Elo rating calculation service.
 *
 * Uses the standard chess Elo formula with dynamic K-factor:
 *   - K = 40 for players with < 30 matches (calibration period)
 *   - K = 10 for players with rating >= 2400 (grandmasters)
 *   - K = 20 otherwise
 */

/** Returns the K-factor for a player based on their stats. */
export function getKFactor(matchesPlayed: number, eloRating: number): number {
  if (matchesPlayed < 30) return 40;
  if (eloRating >= 2400) return 10;
  return 20;
}

/** Computes the expected score for player A against player B. */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export interface EloResult {
  newRatingA: number;
  newRatingB: number;
  deltaA: number;
  deltaB: number;
}

/**
 * Calculates new Elo ratings after a match.
 * @param ratingA  current rating of player A
 * @param ratingB  current rating of player B
 * @param scoreA   actual score for A: 1.0 (win), 0.5 (draw), 0.0 (loss)
 * @param matchesA total matches played by A (before this match)
 * @param matchesB total matches played by B (before this match)
 */
export function calculateElo(
  ratingA: number,
  ratingB: number,
  scoreA: number,
  matchesA: number,
  matchesB: number
): EloResult {
  const eA = expectedScore(ratingA, ratingB);
  const eB = 1 - eA;
  const scoreB = 1 - scoreA;

  const kA = getKFactor(matchesA, ratingA);
  const kB = getKFactor(matchesB, ratingB);

  const deltaA = Math.round(kA * (scoreA - eA));
  const deltaB = Math.round(kB * (scoreB - eB));

  return {
    newRatingA: ratingA + deltaA,
    newRatingB: ratingB + deltaB,
    deltaA,
    deltaB,
  };
}
