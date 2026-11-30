import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const ROUND_PIES = 12;
export const HIT_POINTS = 20;
export const PIE_RADIUS = 18;
export const TARGET_RADIUS = 32;
export const CONVEYOR_Y = HEIGHT - 40;
export const CONVEYOR_SPEED = 70;
export const OVEN_WIDTH = 110;
/** Where a picked-up pie is held, and where every throw starts. */
export const HAND = { x: WIDTH / 2, y: HEIGHT - 100 } as const;
export const TARGET_ROW_Y = 150;
export const TARGET_SPEED = 110;
const SPAWN_INTERVAL = 1.4;
const SPLAT_LIFE = 0.8;

/** Cream pies splat wide but fly slowly; pecan pies fly fast with a small splat. */
export const PIES = {
  cream: { speed: 320, splatRadius: 48 },
  pecan: { speed: 720, splatRadius: 16 },
} as const;

export type PieType = keyof typeof PIES;
export type TargetKind = 'scarecrow' | 'turkey' | 'farmer';

export interface ConveyorPie {
  x: number;
  type: PieType;
}

export interface FlyingPie {
  type: PieType;
  x: number;
  y: number;
  toX: number;
  toY: number;
}

export interface Splat {
  x: number;
  y: number;
  type: PieType;
  /** Points the throw scored, 0 for a miss. */
  points: number;
  age: number;
}

export interface Target {
  kind: TargetKind;
  x: number;
  y: number;
}

export interface PieTossState {
  conveyor: ConveyorPie[];
  spawnTimer: number;
  held: PieType | null;
  flying: FlyingPie[];
  splats: Splat[];
  targets: Target[];
  /** Pies not yet thrown this round. */
  piesLeft: number;
  /** Hits in a row; the next hit scores HIT_POINTS × (combo + 1). */
  combo: number;
  score: number;
  phase: 'playing' | 'over';
}

const KINDS: readonly TargetKind[] = ['scarecrow', 'turkey', 'farmer'];

export function randomPie(random: () => number = Math.random): PieType {
  return random() < 0.5 ? 'cream' : 'pecan';
}

export function createState(random: () => number = Math.random): PieTossState {
  const spacing = WIDTH / KINDS.length;
  return {
    // A few pies are already out of the oven so the round can start at once.
    conveyor: [0, 1, 2].map((i) => ({
      x: OVEN_WIDTH + PIE_RADIUS + i * CONVEYOR_SPEED * SPAWN_INTERVAL,
      type: randomPie(random),
    })),
    spawnTimer: SPAWN_INTERVAL,
    held: null,
    flying: [],
    splats: [],
    targets: KINDS.map((kind, i) => ({ kind, x: spacing * i + spacing / 2, y: TARGET_ROW_Y })),
    piesLeft: ROUND_PIES,
    combo: 0,
    score: 0,
    phase: 'playing',
  };
}

/** Picks up the conveyor pie under the point. Returns false if nothing was picked up. */
export function pickUp(state: PieTossState, x: number, y: number): boolean {
  if (state.phase !== 'playing' || state.held || state.piesLeft === 0) return false;
  const index = state.conveyor.findIndex(
    (pie) => Math.hypot(x - pie.x, y - CONVEYOR_Y) <= PIE_RADIUS + 6,
  );
  if (index === -1) return false;
  state.held = state.conveyor[index].type;
  state.conveyor.splice(index, 1);
  return true;
}

/** Flings the held pie at the aim point. Returns false if no pie was held. */
export function fling(state: PieTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || !state.held) return false;
  state.flying.push({
    type: state.held,
    x: HAND.x,
    y: HAND.y,
    toX: aimX,
    // Pies only fly forwards, towards the back of the booth.
    toY: Math.min(aimY, HAND.y - 1),
  });
  state.held = null;
  state.piesLeft -= 1;
  return true;
}

/** True if a pie of this type landing at (x, y) splats on the target. */
export function splatHits(type: PieType, x: number, y: number, target: Target): boolean {
  return Math.hypot(x - target.x, y - target.y) <= PIES[type].splatRadius + TARGET_RADIUS;
}

/** Scores one landed pie: a hit builds the combo, a miss resets it. Returns the points. */
export function land(state: PieTossState, type: PieType, x: number, y: number): number {
  const hit = state.targets.some((target) => splatHits(type, x, y, target));
  state.combo = hit ? state.combo + 1 : 0;
  const points = hit ? HIT_POINTS * state.combo : 0;
  state.score += points;
  state.splats.push({ x, y, type, points, age: 0 });
  return points;
}

/** Advances the game by `dt` seconds. */
export function step(state: PieTossState, dt: number, random: () => number = Math.random): void {
  for (const target of state.targets) {
    target.x += TARGET_SPEED * dt;
    if (target.x > WIDTH + TARGET_RADIUS) target.x -= WIDTH + TARGET_RADIUS * 2;
  }

  for (const pie of state.conveyor) pie.x += CONVEYOR_SPEED * dt;
  state.conveyor = state.conveyor.filter((pie) => pie.x < WIDTH + PIE_RADIUS);
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.spawnTimer += SPAWN_INTERVAL;
    if (state.phase === 'playing' && state.piesLeft > 0) {
      state.conveyor.push({ x: OVEN_WIDTH - PIE_RADIUS, type: randomPie(random) });
    }
  }

  // Age the old splats first, so a pie that lands this step keeps its full splat.
  for (const splat of state.splats) splat.age += dt;
  state.splats = state.splats.filter((s) => s.age < SPLAT_LIFE);

  const stillFlying: FlyingPie[] = [];
  for (const pie of state.flying) {
    const distance = Math.hypot(pie.toX - pie.x, pie.toY - pie.y);
    const travel = PIES[pie.type].speed * dt;
    if (travel >= distance) {
      land(state, pie.type, pie.toX, pie.toY);
    } else {
      pie.x += ((pie.toX - pie.x) / distance) * travel;
      pie.y += ((pie.toY - pie.y) / distance) * travel;
      stillFlying.push(pie);
    }
  }
  state.flying = stillFlying;

  if (state.piesLeft === 0 && !state.held && state.flying.length === 0) state.phase = 'over';
}

function drawPie(ctx: CanvasRenderingContext2D, type: PieType, x: number, y: number, r: number) {
  const { colors } = theme;
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = type === 'cream' ? colors.stripeB : colors.wood;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  if (type === 'pecan') {
    ctx.fillStyle = colors.accent;
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(angle) * r * 0.4,
        y + Math.sin(angle) * r * 0.4,
        r * 0.12,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
}

function drawTarget(ctx: CanvasRenderingContext2D, target: Target) {
  const { colors } = theme;
  const { x, y } = target;
  const r = TARGET_RADIUS;

  // Every cut-out stands on a wooden post.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(x - 4, y + r * 0.4, 8, r * 1.2);

  if (target.kind === 'scarecrow') {
    ctx.fillRect(x - r, y + r * 0.1, r * 2, 8);
    ctx.fillStyle = colors.stripeB;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y - r * 0.35);
    ctx.lineTo(x + r * 0.8, y - r * 0.35);
    ctx.lineTo(x, y - r);
    ctx.closePath();
    ctx.fill();
  } else if (target.kind === 'turkey') {
    const feathers = [colors.danger, colors.accent, colors.wood, colors.accent, colors.danger];
    feathers.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, Math.PI + (i * Math.PI) / 5, Math.PI + ((i + 1) * Math.PI) / 5);
      ctx.closePath();
      ctx.fill();
    });
    ctx.fillStyle = colors.wood;
    ctx.beginPath();
    ctx.arc(x, y + r * 0.1, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.danger;
    ctx.beginPath();
    ctx.arc(x + r * 0.1, y + r * 0.1, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = colors.danger;
    ctx.fillRect(x - r * 0.55, y + r * 0.05, r * 1.1, r * 0.9);
    ctx.fillStyle = colors.stripeB;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.25, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.wood;
    ctx.fillRect(x - r * 0.7, y - r * 0.6, r * 1.4, 6);
    ctx.fillRect(x - r * 0.4, y - r, r * 0.8, r * 0.4);
  }
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: PieTossState,
  aim: { x: number; y: number },
  time: number,
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning in autumn colours.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.wood : colors.accent;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // The fence the cut-outs travel along.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(0, TARGET_ROW_Y + TARGET_RADIUS * 1.6, WIDTH, 10);
  for (const target of state.targets) drawTarget(ctx, target);

  for (const splat of state.splats) {
    ctx.globalAlpha = 1 - splat.age / SPLAT_LIFE;
    ctx.fillStyle = splat.type === 'cream' ? colors.stripeB : colors.wood;
    ctx.beginPath();
    ctx.arc(splat.x, splat.y, PIES[splat.type].splatRadius, 0, Math.PI * 2);
    ctx.fill();
    if (splat.points > 0) {
      ctx.fillStyle = colors.accent;
      ctx.font = canvasFont('body', 'bold');
      ctx.textAlign = 'center';
      ctx.fillText(`+${splat.points}`, splat.x, splat.y - 30 - splat.age * 40);
    }
  }
  ctx.globalAlpha = 1;

  // Pies shrink as they fly towards the back of the booth.
  for (const pie of state.flying) {
    const depth = (pie.y - TARGET_ROW_Y) / (HAND.y - TARGET_ROW_Y);
    drawPie(ctx, pie.type, pie.x, pie.y, PIE_RADIUS * (0.6 + 0.4 * Math.max(0, depth)));
  }

  // Conveyor belt, with slats that move with it.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, CONVEYOR_Y - PIE_RADIUS - 4, WIDTH, PIE_RADIUS * 2 + 8);
  ctx.fillStyle = colors.wood;
  const offset = ((time / 1000) * CONVEYOR_SPEED) % 40;
  for (let x = offset - 40; x < WIDTH; x += 40) ctx.fillRect(x, CONVEYOR_Y + PIE_RADIUS, 20, 4);
  for (const pie of state.conveyor) drawPie(ctx, pie.type, pie.x, CONVEYOR_Y, PIE_RADIUS);

  // The oven the pies slide out of.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(0, CONVEYOR_Y - 70, OVEN_WIDTH, 70 + PIE_RADIUS + 4);
  ctx.fillStyle = colors.danger;
  ctx.fillRect(OVEN_WIDTH - 50, CONVEYOR_Y - PIE_RADIUS - 6, 50, PIE_RADIUS * 2 + 6);

  if (state.held) {
    const splatRadius = PIES[state.held].splatRadius;
    const toY = Math.min(aim.y, HAND.y - 1);
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(HAND.x, HAND.y);
    ctx.lineTo(aim.x, toY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(aim.x, toY, splatRadius, 0, Math.PI * 2);
    ctx.stroke();
    drawPie(ctx, state.held, HAND.x, HAND.y, PIE_RADIUS);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, 68);
  ctx.textAlign = 'center';
  if (state.combo > 1) {
    ctx.fillStyle = colors.accent;
    ctx.fillText(`Combo ×${state.combo}`, WIDTH / 2, 68);
    ctx.fillStyle = colors.text;
  }
  ctx.textAlign = 'right';
  ctx.fillText(`Pies ${state.piesLeft}/${ROUND_PIES}`, WIDTH - 16, 68);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of pies! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const pieToss: CarnivalGame = {
  id: 'pie-toss',
  name: 'Pie Toss',
  description: 'Grab pies off the conveyor and splat the cut-outs. Hits in a row build a combo.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: TARGET_ROW_Y };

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
        state = createState();
        scoreRecorded = false;
      } else if (state.held) {
        fling(state, aim.x, aim.y);
      } else {
        pickUp(state, aim.x, aim.y);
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
        recordScore(pieToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim, time);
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

export default pieToss;
