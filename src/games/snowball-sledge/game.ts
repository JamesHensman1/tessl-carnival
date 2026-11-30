import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RUN_SECONDS = 60;
export const PRESENT_POINTS = 10;
/** One bonus point for every this many pixels sledged. */
export const DISTANCE_PER_POINT = 100;
export const BASE_SPEED = 200;
/** Pixels per second the sledge gains for every second of the run. */
export const ACCELERATION = 4;
export const STEER_SPEED = 320;
export const SLOW_SECONDS = 2;
export const SLOW_FACTOR = 0.5;
export const LANE = { left: 200, right: 600 } as const;
export const SLEDGE_RADIUS = 16;
/** Where the sledge sits on screen. The lane scrolls up past it. */
export const SLEDGE_Y = 110;
const ROW_GAP = 140;
const FIRST_ROW = 500;
const COURSE_LENGTH = 30000;
const SPRAY_SECONDS = 0.6;

export type ItemKind = 'present' | 'snowman';

export interface Item {
  kind: ItemKind;
  x: number;
  /** Distance down the course, in pixels. */
  y: number;
  radius: number;
  /** Picks the present's wrapping colour. */
  variant: number;
  taken: boolean;
}

export interface Spray {
  x: number;
  y: number;
  age: number;
}

export interface SledgeState {
  x: number;
  /** -1 steers left, 1 steers right, 0 goes straight. */
  steer: number;
  distance: number;
  elapsed: number;
  slowedFor: number;
  presents: number;
  items: Item[];
  sprays: Spray[];
  phase: 'playing' | 'over';
}

/** A small seeded random number generator (mulberry32), so a seed always lays out the same lane. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lays out presents and snowmen down the whole course, the same way for the same seed. */
export function createCourse(seed: number): Item[] {
  const random = seededRandom(seed);
  const items: Item[] = [];
  for (let y = FIRST_ROW; y < COURSE_LENGTH; y += ROW_GAP) {
    const count = random() < 0.35 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const kind: ItemKind = random() < 0.6 ? 'present' : 'snowman';
      const radius = kind === 'present' ? 14 : 18;
      const x = LANE.left + radius + random() * (LANE.right - LANE.left - radius * 2);
      items.push({
        kind,
        x,
        y: y + i * 60,
        radius,
        variant: Math.floor(random() * 3),
        taken: false,
      });
    }
  }
  return items;
}

export function createState(seed = 1): SledgeState {
  return {
    x: (LANE.left + LANE.right) / 2,
    steer: 0,
    distance: 0,
    elapsed: 0,
    slowedFor: 0,
    presents: 0,
    items: createCourse(seed),
    sprays: [],
    phase: 'playing',
  };
}

/** The sledge speeds up gently, and runs at half speed while slowed by a snowman. */
export function currentSpeed(state: SledgeState): number {
  const speed = BASE_SPEED + ACCELERATION * state.elapsed;
  return state.slowedFor > 0 ? speed * SLOW_FACTOR : speed;
}

export function distanceBonus(distance: number): number {
  return Math.floor(distance / DISTANCE_PER_POINT);
}

/** Presents plus the distance bonus. */
export function score(state: SledgeState): number {
  return state.presents * PRESENT_POINTS + distanceBonus(state.distance);
}

/** Advances the run by `dt` seconds. */
export function step(state: SledgeState, dt: number): void {
  for (const spray of state.sprays) spray.age += dt;
  state.sprays = state.sprays.filter((s) => s.age < SPRAY_SECONDS);
  if (state.phase !== 'playing') return;

  const time = Math.min(dt, RUN_SECONDS - state.elapsed);
  const speed = currentSpeed(state);
  const from = state.distance;
  state.distance += speed * time;
  state.elapsed += time;
  state.slowedFor = Math.max(0, state.slowedFor - time);

  const steer = Math.sign(state.steer);
  state.x = Math.min(
    LANE.right - SLEDGE_RADIUS,
    Math.max(LANE.left + SLEDGE_RADIUS, state.x + steer * STEER_SPEED * time),
  );

  for (const item of state.items) {
    if (item.taken) continue;
    const reach = item.radius + SLEDGE_RADIUS;
    if (item.y < from - reach || item.y > state.distance + reach) continue;
    if (Math.abs(item.x - state.x) > reach) continue;
    item.taken = true;
    if (item.kind === 'present') {
      state.presents += 1;
    } else {
      state.slowedFor = SLOW_SECONDS;
      state.sprays.push({ x: item.x, y: item.y, age: 0 });
    }
  }

  if (state.elapsed >= RUN_SECONDS) state.phase = 'over';
}

function draw(ctx: CanvasRenderingContext2D, state: SledgeState) {
  const { colors } = theme;
  const screenY = (y: number) => SLEDGE_Y + y - state.distance;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = colors.stripeB;
  ctx.fillRect(LANE.left, 0, LANE.right - LANE.left, HEIGHT);

  // Fence posts along the lane, so the scrolling shows.
  ctx.fillStyle = colors.wood;
  const offset = state.distance % 80;
  for (let y = -offset; y < HEIGHT; y += 80) {
    ctx.fillRect(LANE.left - 14, y, 8, 30);
    ctx.fillRect(LANE.right + 6, y, 8, 30);
  }

  const presentColors = [colors.stripeA, colors.accent, colors.water];
  for (const item of state.items) {
    if (item.taken) continue;
    const y = screenY(item.y);
    if (y < -40 || y > HEIGHT + 40) continue;
    if (item.kind === 'present') {
      const size = item.radius * 2;
      ctx.fillStyle = presentColors[item.variant % presentColors.length];
      ctx.fillRect(item.x - item.radius, y - item.radius, size, size);
      ctx.fillStyle = colors.surface;
      ctx.fillRect(item.x - 2, y - item.radius, 4, size);
      ctx.fillRect(item.x - item.radius, y - 2, size, 4);
    } else {
      ctx.strokeStyle = colors.muted;
      ctx.lineWidth = 2;
      ctx.fillStyle = colors.stripeB;
      for (const [dy, r] of [
        [6, item.radius],
        [-item.radius, item.radius * 0.65],
      ]) {
        ctx.beginPath();
        ctx.arc(item.x, y + dy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = colors.accent;
      ctx.fillRect(item.x, y - item.radius - 2, 8, 4);
    }
  }

  ctx.fillStyle = colors.stripeB;
  ctx.strokeStyle = colors.muted;
  for (const spray of state.sprays) {
    const y = screenY(spray.y);
    const spread = 12 + spray.age * 120;
    ctx.globalAlpha = 1 - spray.age / SPRAY_SECONDS;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(spray.x + Math.cos(angle) * spread, y + Math.sin(angle) * spread, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // The sledge, with its rider.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(state.x - SLEDGE_RADIUS, SLEDGE_Y - 8, SLEDGE_RADIUS * 2, 16);
  ctx.fillStyle = state.slowedFor > 0 ? colors.water : colors.stripeA;
  ctx.beginPath();
  ctx.arc(state.x, SLEDGE_Y - 12, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Presents ${state.presents}`, 16, 32);
  ctx.fillText(`Distance +${distanceBonus(state.distance)}`, 16, 60);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${Math.ceil(RUN_SECONDS - state.elapsed)}`, WIDTH - 16, 32);
  ctx.fillText(`Score ${score(state)}`, WIDTH - 16, 60);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Run over! You scored ${score(state)}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Press space or click to sledge again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

const LEFT_KEYS = new Set(['ArrowLeft', 'a', 'A']);
const RIGHT_KEYS = new Set(['ArrowRight', 'd', 'D']);

export const snowballSledge: CarnivalGame = {
  id: 'snowball-sledge',
  name: 'Snowball Sledge',
  description: 'Sledge for 60 seconds, grab the presents and dodge the snowmen.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let runs = 1;
    let state = createState(runs);
    let scoreRecorded = false;
    const held = { left: false, right: false };

    const restart = () => {
      runs += 1;
      state = createState(runs);
      scoreRecorded = false;
    };
    const onKey = (event: KeyboardEvent) => {
      const down = event.type === 'keydown';
      if (LEFT_KEYS.has(event.key)) held.left = down;
      else if (RIGHT_KEYS.has(event.key)) held.right = down;
      else if (down && state.phase === 'over' && (event.key === ' ' || event.key === 'Enter')) {
        restart();
      } else return;
      event.preventDefault();
    };
    const onDown = () => {
      if (state.phase === 'over') restart();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      state.steer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(snowballSledge.id, score(state));
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default snowballSledge;
