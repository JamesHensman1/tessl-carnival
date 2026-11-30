import { theme } from '../carnival';
import type { Season } from '../carnival/season';

/**
 * The midway's Christmas look: red-and-white bunting, frosty paths, a big tree
 * at the far end of the avenue, string lights, wreaths on the booth signs and
 * light snow. The pattern and the snow are plain functions, so they test
 * without a browser; the draw helpers are small and take screen pixels.
 */

type Ctx = CanvasRenderingContext2D;
type Pt = readonly [number, number];

const { colors } = theme;

export function isChristmas(season: Season): boolean {
  return season === 'christmas';
}

/** The colours Christmas changes, all from the carnival theme. */
export const christmasPalette = {
  bunting: [colors.stripeA, colors.stripeB],
  /** The paths are cream, washed with `frost` at `frostAlpha`. */
  path: colors.stripeB,
  frost: colors.water,
  frostAlpha: 0.3,
  /** String light colours, in order along each string. */
  lights: [colors.stripeA, colors.accent, colors.water, colors.stripeB],
  star: colors.accent,
  bow: colors.stripeA,
  snow: colors.stripeB,
} as const;

/** The greens and wood the tree and wreaths are drawn in, from the map's scenery. */
export interface Greens {
  leaf: string;
  leafShade: string;
  trunk: string;
}

// ── The twinkle pattern ───────────────────────────────────────────────────

/**
 * Whether string light `i` is lit at `t` seconds. Each light blinks on its own
 * beat, so neighbours rarely go dark together, and most are lit at any time.
 */
export function twinkleOn(t: number, i: number): boolean {
  return Math.sin(t * (2 + (i % 3) * 0.7) + i * 2.4) > -0.5;
}

/** The colour of string light `i`. */
export function lightColor(i: number): string {
  const { lights } = christmasPalette;
  return lights[((i % lights.length) + lights.length) % lights.length];
}

// ── Snow ──────────────────────────────────────────────────────────────────

/** The most snowflakes ever on screen, so the snow stays fast on slow laptops. */
export const SNOW_CAP = 120;
/** Screen pixels of view per snowflake, before the cap. */
const PIXELS_PER_FLAKE = 6000;

/** How many snowflakes a view `width` by `height` CSS pixels gets: never more than the cap. */
export function snowCount(width: number, height: number): number {
  const area = Math.max(0, width) * Math.max(0, height);
  return Math.min(SNOW_CAP, Math.round(area / PIXELS_PER_FLAKE));
}

/** A snowflake, in view fractions: x and y run from 0 to 1 across the view. */
export interface Snowflake {
  x: number;
  y: number;
  /** Radius in CSS pixels. */
  size: number;
  /** Views per second it falls. */
  speed: number;
  /** Where in its side-to-side sway it starts. */
  phase: number;
}

export function createSnow(count: number, random: () => number): Snowflake[] {
  return Array.from({ length: Math.min(SNOW_CAP, Math.max(0, count)) }, () => ({
    x: random(),
    y: random(),
    size: 0.8 + random() * 1.4,
    speed: 0.04 + random() * 0.05,
    phase: random() * Math.PI * 2,
  }));
}

/** Moves each flake down and sways it sideways; flakes leaving the view come back on the far side. */
export function updateSnow(flakes: Snowflake[], dt: number, t: number) {
  for (const flake of flakes) {
    flake.y += flake.speed * dt;
    flake.x += Math.sin(t * 0.8 + flake.phase) * 0.01 * dt;
    flake.y = ((flake.y % 1) + 1) % 1;
    flake.x = ((flake.x % 1) + 1) % 1;
  }
}

/** The snow over a view `width` by `height` pixels. */
export function drawSnow(ctx: Ctx, flakes: readonly Snowflake[], width: number, height: number) {
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = christmasPalette.snow;
  ctx.beginPath();
  for (const flake of flakes) {
    const x = flake.x * width;
    const y = flake.y * height;
    ctx.moveTo(x + flake.size, y);
    ctx.arc(x, y, flake.size, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

// ── Draw helpers ──────────────────────────────────────────────────────────

/** One string light: lit in its colour when it twinkles on, dim otherwise. */
export function drawStringLight(ctx: Ctx, x: number, y: number, t: number, i: number, r = 1.3) {
  ctx.globalAlpha = twinkleOn(t, i) ? 1 : 0.35;
  ctx.fillStyle = lightColor(i);
  ctx.beginPath();
  ctx.arc(x, y + r, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** A wreath with a red bow, centred on (x, y). */
export function drawWreath(ctx: Ctx, x: number, y: number, r: number, greens: Greens) {
  ctx.lineWidth = r * 0.55;
  ctx.strokeStyle = greens.leafShade;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = greens.leaf;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = christmasPalette.bow;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.lineTo(x - r * 0.6, y + r - r * 0.35);
  ctx.lineTo(x - r * 0.6, y + r + r * 0.35);
  ctx.moveTo(x, y + r);
  ctx.lineTo(x + r * 0.6, y + r - r * 0.35);
  ctx.lineTo(x + r * 0.6, y + r + r * 0.35);
  ctx.fill();
}

/** How tall the tree stands, in world pixels, to the top of its star. */
export const TREE_HEIGHT = 96;
const TREE_TIERS = 4;
const TREE_RADIUS = 26;

/** Where string light `i` of `count` hangs on the tree, relative to its foot. */
export function treeLightSpot(i: number, count: number): Pt {
  const s = (i + 0.5) / count;
  const z = 14 + s * (TREE_HEIGHT - 30);
  const half = TREE_RADIUS * (1 - (z - 10) / (TREE_HEIGHT - 10));
  const across = Math.sin(i * 2.4) * half * 0.8;
  return [across, -z];
}

/** The big tree, its foot at (x, y), with twinkling lights and a star. */
export function drawChristmasTree(ctx: Ctx, x: number, y: number, t: number, greens: Greens) {
  ctx.fillStyle = greens.trunk;
  ctx.fillRect(x - 3.5, y - 12, 7, 12);
  for (let tier = 0; tier < TREE_TIERS; tier++) {
    const base = y - 10 - tier * 18;
    const half = TREE_RADIUS * (1 - tier / (TREE_TIERS + 0.5));
    const top = base - 30;
    ctx.fillStyle = greens.leafShade;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, base);
    ctx.lineTo(x, base + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = greens.leaf;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, base + 3);
    ctx.lineTo(x - half, base);
    ctx.closePath();
    ctx.fill();
  }
  const count = 18;
  for (let i = 0; i < count; i++) {
    const [dx, dy] = treeLightSpot(i, count);
    drawStringLight(ctx, x + dx, y + dy, t, i, 1.6);
  }
  // The star on top.
  const sx = x;
  const sy = y - TREE_HEIGHT + 6;
  ctx.fillStyle = christmasPalette.star;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 7 : 3;
    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

// ── The booth list ────────────────────────────────────────────────────────

export const CHRISTMAS_GAME_ID = 'snowball-sledge';

/** The booths in list order: at Christmas, Snowball Sledge first when it exists. */
export function boothOrder<T extends { id: string }>(games: readonly T[], season: Season): T[] {
  const sledge = games.find((game) => game.id === CHRISTMAS_GAME_ID);
  if (!isChristmas(season) || !sledge) return [...games];
  return [sledge, ...games.filter((game) => game !== sledge)];
}
