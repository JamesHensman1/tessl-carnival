/** Where a player stands on the carnival passport. */
export interface Passport {
  /** The games that have at least one score. */
  stamped: Set<string>;
  /** How many booths with a game have a stamp. */
  played: number;
  /** How many booths have a game. "Coming soon" booths don't count. */
  total: number;
  /** Every booth with a game has a stamp. */
  complete: boolean;
}

/**
 * Stamps each booth whose game has a score. `gameIds` lists the booths, with
 * undefined for a "coming soon" booth; `best` is the scores module's bestScore.
 */
export function passport(
  gameIds: readonly (string | undefined)[],
  best: (gameId: string) => number | undefined,
): Passport {
  const games = new Set(gameIds.filter((id): id is string => id !== undefined));
  const stamped = new Set([...games].filter((id) => best(id) !== undefined));
  return {
    stamped,
    played: stamped.size,
    total: games.size,
    complete: games.size > 0 && stamped.size === games.size,
  };
}

/** The progress line above the booths list, e.g. "Passport: 2 of 5 booths". */
export function passportText({ played, total, complete }: Passport): string {
  return complete ? 'Passport complete!' : `Passport: ${played} of ${total} booths`;
}
