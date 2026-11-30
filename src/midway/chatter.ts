import type { Box } from './render';
import { toScreen, type Point, type Visitor } from './world';

/** How long a speech bubble stays up, in seconds. */
export const BUBBLE_TIME = 3;
/** Never more speech bubbles than this on screen at once. */
export const MAX_BUBBLES = 2;
/** Only visitors this many tiles from the player speak up. */
export const CHAT_RANGE = 6;
/** How far above a visitor's feet their bubble's tail points, in screen pixels. */
export const BUBBLE_RISE = 42;

/** Friendly chatter that fits any midway. */
export const CHATTER = [
  'I want that giant teddy!',
  'Popcorn, anyone?',
  'What a day for the fair!',
  'Ferris wheel next!',
  'One more go, please!',
  'Cotton candy for everyone!',
  'Did you hear that bell?',
  'Best. Day. Ever.',
] as const;

/** Chatter about a game, with `{game}` standing in for its name. */
export const GAME_CHATTER = [
  'Have you tried {game}?',
  'I keep losing at {game}!',
  '{game} next, then snacks.',
  'Bet I can beat you at {game}.',
  'I nearly won at {game}!',
] as const;

export interface Bubble {
  speaker: Visitor;
  text: string;
  /** Seconds since the bubble appeared. */
  age: number;
}

export interface Chatter {
  bubbles: Bubble[];
  /** Seconds until the next visitor speaks up. */
  wait: number;
}

/** A bubble's size, tail included, in the same pixels as `toScreen`. */
export type Measure = (text: string) => { w: number; h: number };

export function createChatter(random: () => number): Chatter {
  return { bubbles: [], wait: 1 + random() * 2 };
}

/** A line of chatter. About half of them name one of the midway's games. */
export function chatterLine(games: readonly { name: string }[], random: () => number): string {
  if (games.length > 0 && random() < 0.5) {
    const line = GAME_CHATTER[Math.floor(random() * GAME_CHATTER.length)];
    const game = games[Math.floor(random() * games.length)];
    return line.replace('{game}', game.name);
  }
  return CHATTER[Math.floor(random() * CHATTER.length)];
}

/** Where a bubble sits: centred over the speaker's head, its tail at their hat. */
export function bubbleBox(speaker: Point, size: { w: number; h: number }): Box {
  const p = toScreen(speaker.x, speaker.y);
  const bottom = p.y - BUBBLE_RISE;
  return { left: p.x - size.w / 2, right: p.x + size.w / 2, top: bottom - size.h, bottom };
}

/** The screen box the player is drawn in. */
export function playerBox(player: Point): Box {
  const p = toScreen(player.x, player.y);
  return { left: p.x - 10, right: p.x + 10, top: p.y - 40, bottom: p.y + 4 };
}

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const inRange = (visitor: Point, player: Point) =>
  Math.hypot(visitor.x - player.x, visitor.y - player.y) <= CHAT_RANGE;

/**
 * Picks a visitor near the player to say a line: one who isn't already talking
 * and whose bubble wouldn't cover the player. Undefined when nobody fits.
 */
export function pickSpeaker(
  chatter: Chatter,
  visitors: readonly Visitor[],
  player: Point,
  games: readonly { name: string }[],
  random: () => number,
  measure: Measure,
): Bubble | undefined {
  const text = chatterLine(games, random);
  const size = measure(text);
  const near = visitors.filter(
    (v) =>
      inRange(v, player) &&
      !chatter.bubbles.some((b) => b.speaker === v) &&
      !overlaps(bubbleBox(v, size), playerBox(player)),
  );
  if (near.length === 0) return undefined;
  return { speaker: near[Math.floor(random() * near.length)], text, age: 0 };
}

/**
 * Ages the bubbles and drops finished ones, and any whose speaker has wandered
 * off or in front of the player. Every few seconds, someone new speaks up.
 */
export function updateChatter(
  chatter: Chatter,
  visitors: readonly Visitor[],
  player: Point,
  games: readonly { name: string }[],
  dt: number,
  random: () => number,
  measure: Measure,
) {
  for (const bubble of chatter.bubbles) bubble.age += dt;
  chatter.bubbles = chatter.bubbles.filter(
    (b) =>
      b.age < BUBBLE_TIME &&
      inRange(b.speaker, player) &&
      !overlaps(bubbleBox(b.speaker, measure(b.text)), playerBox(player)),
  );

  chatter.wait -= dt;
  if (chatter.wait > 0) return;
  chatter.wait = 2 + random() * 3;
  if (chatter.bubbles.length >= MAX_BUBBLES) return;
  const bubble = pickSpeaker(chatter, visitors, player, games, random, measure);
  if (bubble) chatter.bubbles.push(bubble);
}
