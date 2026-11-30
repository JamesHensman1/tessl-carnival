import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const DARTS_PER_ROUND = 10;
export const POP_SCORE = 10;
export const GOLDEN_SCORE = 50;
export const GOLDEN_TICKETS = 3;
export const DART_SPEED = 900;
/** Pulls darts down, in px/s², so you aim slightly high. */
export const GRAVITY = 400;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
export const BALLOON_RADIUS = 24;
const COLUMNS = 8;
const ROWS = [
  { y: 100, drift: 0 },
  { y: 170, drift: 30 },
  { y: 240, drift: 0 },
];
const DRIFT_SPEED = 1.2;
const BALLOON_COLORS = [
  theme.colors.danger,
  theme.colors.accent,
  theme.colors.water,
  theme.colors.stripeA,
] as const;

export interface Balloon {
  /** Where the balloon hangs; drifting balloons swing either side of it. */
  homeX: number;
  x: number;
  y: number;
  /** How far the balloon drifts to each side, in pixels. 0 holds still. */
  drift: number;
  golden: boolean;
  popped: boolean;
}

export interface Dart {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Pop {
  x: number;
  y: number;
  points: number;
  age: number;
}

export interface BalloonDartsState {
  balloons: Balloon[];
  darts: Dart[];
  pops: Pop[];
  dartsLeft: number;
  score: number;
  time: number;
  phase: 'playing' | 'over';
}

/** A small seeded random number generator (mulberry32), so tests can fix the tickets. */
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

/** The same seed always hides the golden tickets behind the same balloons. */
export function createState(seed: number): BalloonDartsState {
  const spacing = WIDTH / COLUMNS;
  const balloons: Balloon[] = ROWS.flatMap((row) =>
    Array.from({ length: COLUMNS }, (_, i) => {
      const x = spacing * i + spacing / 2;
      return { homeX: x, x, y: row.y, drift: row.drift, golden: false, popped: false };
    }),
  );

  const random = seededRandom(seed);
  const indexes = balloons.map((_, i) => i);
  for (let i = 0; i < GOLDEN_TICKETS; i++) {
    const pick = i + Math.floor(random() * (indexes.length - i));
    [indexes[i], indexes[pick]] = [indexes[pick], indexes[i]];
    balloons[indexes[i]].golden = true;
  }

  return {
    balloons,
    darts: [],
    pops: [],
    dartsLeft: DARTS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

export function scoreForPop(balloon: Balloon): number {
  return balloon.golden ? GOLDEN_SCORE : POP_SCORE;
}

export function isHit(dart: Dart, balloon: Balloon): boolean {
  return !balloon.popped && Math.hypot(dart.x - balloon.x, dart.y - balloon.y) <= BALLOON_RADIUS;
}

/** Throws one dart straight at the aim point. Gravity bends it down on the way. */
export function throwDart(state: BalloonDartsState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.dartsLeft === 0) return false;
  const dx = aimX - THROWER.x;
  const dy = Math.min(aimY - THROWER.y, -1);
  const length = Math.hypot(dx, dy);
  state.darts.push({
    x: THROWER.x,
    y: THROWER.y,
    vx: (dx / length) * DART_SPEED,
    vy: (dy / length) * DART_SPEED,
  });
  state.dartsLeft -= 1;
  return true;
}

/** Moves a dart along its arc by `dt` seconds. */
export function moveDart(dart: Dart, dt: number): void {
  dart.x += dart.vx * dt;
  dart.y += dart.vy * dt + 0.5 * GRAVITY * dt * dt;
  dart.vy += GRAVITY * dt;
}

/** Advances the game by `dt` seconds. */
export function step(state: BalloonDartsState, dt: number): void {
  state.time += dt;
  for (const balloon of state.balloons) {
    balloon.x = balloon.homeX + balloon.drift * Math.sin(state.time * DRIFT_SPEED);
  }

  const remaining: Dart[] = [];
  for (const dart of state.darts) {
    moveDart(dart, dt);
    const balloon = state.balloons.find((b) => isHit(dart, b));
    if (balloon) {
      balloon.popped = true;
      const points = scoreForPop(balloon);
      state.score += points;
      state.pops.push({ x: balloon.x, y: balloon.y, points, age: 0 });
    } else if (dart.y < HEIGHT + 10 && dart.x > -10 && dart.x < WIDTH + 10) {
      remaining.push(dart);
    }
  }
  state.darts = remaining;

  for (const pop of state.pops) pop.age += dt;
  state.pops = state.pops.filter((p) => p.age < 0.8);

  if (state.dartsLeft === 0 && state.darts.length === 0) state.phase = 'over';
}

function drawDart(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = theme.colors.wood;
  ctx.fillRect(-18, -2, 18, 4);
  ctx.fillStyle = theme.colors.muted;
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 3);
  ctx.fill();
  ctx.fillStyle = theme.colors.stripeA;
  ctx.fillRect(-22, -5, 6, 10);
  ctx.restore();
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: BalloonDartsState,
  aim: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // The cork board behind the balloons.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, 60, WIDTH, 230);
  ctx.fillStyle = colors.wood;
  ctx.fillRect(0, 286, WIDTH, 8);

  state.balloons.forEach((balloon, i) => {
    if (balloon.popped) return;
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(balloon.x, balloon.y + BALLOON_RADIUS);
    ctx.lineTo(balloon.x, balloon.y + BALLOON_RADIUS + 14);
    ctx.stroke();
    ctx.fillStyle = BALLOON_COLORS[i % BALLOON_COLORS.length];
    ctx.beginPath();
    ctx.ellipse(balloon.x, balloon.y, BALLOON_RADIUS * 0.85, BALLOON_RADIUS, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.stripeB;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(balloon.x - 7, balloon.y - 9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  for (const dart of state.darts) {
    drawDart(ctx, dart.x, dart.y, Math.atan2(dart.vy, dart.vx));
  }

  ctx.textAlign = 'center';
  for (const pop of state.pops) {
    ctx.globalAlpha = 1 - pop.age / 0.8;
    ctx.fillStyle = pop.points === GOLDEN_SCORE ? colors.accent : colors.text;
    ctx.font = canvasFont(pop.points === GOLDEN_SCORE ? 'title' : 'body', 'bold');
    const label = pop.points === GOLDEN_SCORE ? `Golden ticket! +${pop.points}` : `+${pop.points}`;
    ctx.fillText(label, pop.x, pop.y - pop.age * 60);
  }
  ctx.globalAlpha = 1;

  // The next dart, in hand and pointing at the aim.
  if (state.phase === 'playing' && state.dartsLeft > 0) {
    const angle = Math.atan2(Math.min(aim.y - THROWER.y, -1), aim.x - THROWER.x);
    drawDart(ctx, THROWER.x, THROWER.y, angle);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Darts ${state.dartsLeft}/${DARTS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of darts! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const balloonDarts: CarnivalGame = {
  id: 'balloon-darts',
  name: 'Balloon Darts',
  description: 'Pop balloons with 10 darts. Aim a little high, and hunt for golden tickets.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const newRound = () => createState(Math.floor(Math.random() * 2 ** 32));
    let state = newRound();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: 0 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = newRound();
        scoreRecorded = false;
      } else {
        throwDart(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(balloonDarts.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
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

export default balloonDarts;
