export interface PrizeTier {
  name: string;
  /** The lowest score that wins this prize. */
  minScore: number;
}

/** The best prize a score has earned, or undefined if it earned none. */
export function prizeFor(score: number, tiers: readonly PrizeTier[]): PrizeTier | undefined {
  return [...tiers].sort((a, b) => b.minScore - a.minScore).find((tier) => score >= tier.minScore);
}

/**
 * One line for the booth card: the prize a best score has won, the next prize
 * to aim for, or both. Empty when the game has no prizes.
 */
export function prizeText(best: number | undefined, tiers: readonly PrizeTier[]): string {
  const won = best === undefined ? undefined : prizeFor(best, tiers);
  const next = [...tiers]
    .sort((a, b) => a.minScore - b.minScore)
    .find((tier) => best === undefined || tier.minScore > best);
  const aim = next && `Score ${next.minScore} for a ${next.name}`;
  if (won && aim) return `Prize: ${won.name}. ${aim}`;
  if (won) return `Prize: ${won.name}`;
  return aim ?? '';
}
