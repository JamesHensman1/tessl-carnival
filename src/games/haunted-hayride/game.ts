import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RIDE_SECONDS = 45;
export const GHOST_POINTS = 10;
export const BOO_GHOST_PENALTY = 20;
/** Track speed in pixels per second at the start of the ride. */
export const START_SPEED = 120;
/** How much the track speed grows each second. */
export const ACCELERATION = 6;
/** A ghost or boo-ghost pops out each time the cart covers this much track. */
export const SPAWN_DISTANCE = 160;
/** Seconds a ghost stays out before it ducks back in. */
export const GHOST_LIFE = 1.4;
/** Chance that a spawn is a friendly boo-ghost rather than a ghost. */
export const BOO_GHOST_CHANCE = 0.3;
export const GHOST_RADIUS = 28;

const SIDE_MARGIN = 70;
const SIDE_WIDTH = 160;
const GHOST_TOP = 110;
const GHOST_BOTTOM = HEIGHT - 120;

export type GhostKind = 'ghost' | 'boo-ghost';

export interface Ghost {
  x: number;
  y: number;
  kind: GhostKind;
  /** Seconds since it popped out. */
  age: number;
}

export interface Zap {
  x: number;
  y: number;
  points: number;
  age: number;
}

export interface HauntedHayrideState {
  ghosts: Ghost[];
  zaps: Zap[];
  score: number;
  /** Seconds since the ride started. */
  elapsed: number;
  /** Track speed in pixels per second. */
  speed: number;
  /** How far the cart has rolled, in pixels. */
  distance: number;
  /** Track still to cover before the next ghost pops out. */
  untilSpawn: number;
  /** Seed for the next spawn, so the same seed gives the same ride. */
  seed: number;
  phase: 'playing' | 'over';
}

export function createState(seed = 1): HauntedHayrideState {
  return {
    ghosts: [],
    zaps: [],
    score: 0,
    elapsed: 0,
    speed: START_SPEED,
    distance: 0,
    untilSpawn: SPAWN_DISTANCE,
    seed: seed >>> 0,
    phase: 'playing',
  };
}

/** Mulberry32: returns a number in [0, 1) and moves the state's seed on. */
export function nextRandom(state: HauntedHayrideState): number {
  state.seed = (state.seed + 0x6d2b79f5) >>> 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Track speed after `elapsed` seconds of the ride. */
export function speedAt(elapsed: number): number {
  return START_SPEED + ACCELERATION * elapsed;
}

/** Pops a ghost or a boo-ghost out of one side of the track. */
export function spawnGhost(state: HauntedHayrideState): Ghost {
  const left = nextRandom(state) < 0.5;
  const offset = SIDE_MARGIN + nextRandom(state) * (SIDE_WIDTH - SIDE_MARGIN);
  const ghost: Ghost = {
    x: left ? offset : WIDTH - offset,
    y: GHOST_TOP + nextRandom(state) * (GHOST_BOTTOM - GHOST_TOP),
    kind: nextRandom(state) < BOO_GHOST_CHANCE ? 'boo-ghost' : 'ghost',
    age: 0,
  };
  state.ghosts.push(ghost);
  return ghost;
}

export function isOnGhost(ghost: Ghost, x: number, y: number): boolean {
  return Math.hypot(x - ghost.x, y - ghost.y) <= GHOST_RADIUS;
}

/**
 * Zaps the newest ghost under the lantern. A ghost scores 10 and a boo-ghost
 * costs 20, though the score never drops below zero. Returns the points
 * gained or lost, or undefined if nothing was there.
 */
export function zap(state: HauntedHayrideState, x: number, y: number): number | undefined {
  if (state.phase !== 'playing') return undefined;
  for (let i = state.ghosts.length - 1; i >= 0; i--) {
    const ghost = state.ghosts[i];
    if (!isOnGhost(ghost, x, y)) continue;
    const points = ghost.kind === 'ghost' ? GHOST_POINTS : -BOO_GHOST_PENALTY;
    state.score = Math.max(0, state.score + points);
    state.ghosts.splice(i, 1);
    state.zaps.push({ x: ghost.x, y: ghost.y, points, age: 0 });
    return points;
  }
  return undefined;
}

/** Advances the ride by `dt` seconds. */
export function step(state: HauntedHayrideState, dt: number): void {
  if (state.phase !== 'playing') return;
  const time = Math.min(dt, RIDE_SECONDS - state.elapsed);

  state.elapsed += time;
  state.speed = speedAt(state.elapsed);
  const travelled = state.speed * time;
  state.distance += travelled;

  for (const ghost of state.ghosts) ghost.age += time;
  state.ghosts = state.ghosts.filter((g) => g.age < GHOST_LIFE);

  // The faster the cart goes, the sooner the next ghost pops out.
  state.untilSpawn -= travelled;
  while (state.untilSpawn <= 0) {
    spawnGhost(state);
    state.untilSpawn += SPAWN_DISTANCE;
  }

  for (const z of state.zaps) z.age += time;
  state.zaps = state.zaps.filter((z) => z.age < 0.6);

  if (state.elapsed >= RIDE_SECONDS) {
    state.phase = 'over';
    state.ghosts = [];
  }
}

function drawGhost(ctx: CanvasRenderingContext2D, ghost: Ghost) {
  const { colors } = theme;
  // Rise out of the dark, then sink back in at the end of its life.
  const rise = Math.min(ghost.age / 0.2, 1, (GHOST_LIFE - ghost.age) / 0.2);
  const r = GHOST_RADIUS;
  ctx.globalAlpha = Math.max(rise, 0);

  ctx.fillStyle = ghost.kind === 'ghost' ? colors.text : colors.muted;
  ctx.beginPath();
  ctx.arc(ghost.x, ghost.y - r * 0.2, r, Math.PI, 0);
  ctx.lineTo(ghost.x + r, ghost.y + r);
  for (let i = 0; i < 4; i++) {
    const x = ghost.x + r - (i + 0.5) * (r / 2);
    ctx.lineTo(x, ghost.y + r * (i % 2 === 0 ? 0.6 : 1));
  }
  ctx.lineTo(ghost.x - r, ghost.y + r);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(ghost.x - r * 0.35, ghost.y - r * 0.3, r * 0.14, 0, Math.PI * 2);
  ctx.arc(ghost.x + r * 0.35, ghost.y - r * 0.3, r * 0.14, 0, Math.PI * 2);
  ctx.fill();

  if (ghost.kind === 'ghost') {
    // A spooky open mouth.
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y + r * 0.2, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A smile and a waving hand.
    ctx.strokeStyle = colors.background;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    const wave = Math.sin(ghost.age * 12) * 0.5;
    ctx.save();
    ctx.translate(ghost.x + r * 0.9, ghost.y - r * 0.1);
    ctx.rotate(-0.8 + wave);
    ctx.fillStyle = colors.muted;
    ctx.fillRect(0, -5, r * 0.7, 10);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: HauntedHayrideState,
  lantern: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // The track, with sleepers scrolling towards the cart.
  const trackLeft = WIDTH / 2 - 120;
  ctx.fillStyle = colors.surface;
  ctx.fillRect(trackLeft, 0, 240, HEIGHT);
  ctx.fillStyle = colors.wood;
  const gap = 60;
  const shift = state.distance % gap;
  for (let y = shift - gap; y < HEIGHT; y += gap) {
    ctx.fillRect(trackLeft + 20, y, 200, 12);
  }
  ctx.fillStyle = colors.muted;
  ctx.fillRect(trackLeft + 50, 0, 6, HEIGHT);
  ctx.fillRect(trackLeft + 184, 0, 6, HEIGHT);

  // Lantern light around the pointer.
  ctx.fillStyle = colors.accent;
  ctx.globalAlpha = 0.15;
  ctx.beginPath();
  ctx.arc(lantern.x, lantern.y, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  for (const ghost of state.ghosts) drawGhost(ctx, ghost);

  ctx.textAlign = 'center';
  ctx.font = canvasFont('body', 'bold');
  for (const z of state.zaps) {
    ctx.globalAlpha = 1 - z.age / 0.6;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(z.x, z.y, GHOST_RADIUS + z.age * 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = z.points > 0 ? colors.accent : colors.danger;
    ctx.fillText(z.points > 0 ? `+${z.points}` : `${z.points}`, z.x, z.y - 40 - z.age * 40);
  }
  ctx.globalAlpha = 1;

  // The cart.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(WIDTH / 2 - 70, HEIGHT - 70, 140, 50);
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(WIDTH / 2, HEIGHT - 82, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  const left = Math.ceil(RIDE_SECONDS - state.elapsed);
  ctx.fillText(`Ride ${left}s`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Ride over! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to ride again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const hauntedHayride: CarnivalGame = {
  id: 'haunted-hayride',
  name: 'Haunted Hayride',
  description:
    'Zap the ghosts with your lantern as the cart speeds up, but spare the friendly ones.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const newRide = () => createState(Math.floor(Math.random() * 2 ** 32));
    let state = newRide();
    let scoreRecorded = false;
    const lantern = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(lantern, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(lantern, toCanvas(event));
      if (state.phase === 'over') {
        state = newRide();
        scoreRecorded = false;
      } else {
        zap(state, lantern.x, lantern.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't skip the whole ride.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(hauntedHayride.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, lantern);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default hauntedHayride;
