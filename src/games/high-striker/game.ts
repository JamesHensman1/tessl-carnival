import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const SWINGS_PER_ROUND = 5;
/** How fast the meter moves before the first swing, as a fraction of its length per second. */
export const START_METER_SPEED = 0.8;
/** Each swing multiplies the meter's speed by this. */
export const METER_SPEEDUP = 1.3;
/** How fast the puck flies, as a fraction of the tower per second. */
export const PUCK_SPEED = 1.6;

/** Marks on the tower, highest first. A puck scores the highest mark it reaches. */
export const MARKS = [
  { height: 1, points: 100, label: 'BELL' },
  { height: 0.8, points: 50, label: 'Strongman' },
  { height: 0.6, points: 30, label: 'Mighty' },
  { height: 0.4, points: 20, label: 'Not bad' },
  { height: 0.2, points: 10, label: 'Wimpy' },
] as const;

const TOWER = { x: WIDTH / 2, top: 90, bottom: HEIGHT - 70 } as const;
const METER = { x: WIDTH / 2 - 190, top: 120, bottom: HEIGHT - 90, width: 34 } as const;

export interface Puck {
  /** Current height, from 0 (the base) to 1 (the bell). */
  height: number;
  /** The height this swing sends the puck to. */
  peak: number;
  rising: boolean;
}

export interface HighStrikerState {
  /** The meter's position, from 0 (empty) to 1 (full). */
  meter: number;
  /** 1 while the meter climbs, -1 while it falls. */
  meterDirection: 1 | -1;
  /** Full sweeps of the meter per second. */
  meterSpeed: number;
  /** The puck in flight, or null while waiting for a swing. */
  puck: Puck | null;
  swings: number;
  score: number;
  /** Points from the last swing that landed, for the display. */
  lastPoints: number | null;
  phase: 'playing' | 'over';
}

export function createState(): HighStrikerState {
  return {
    meter: 0,
    meterDirection: 1,
    meterSpeed: START_METER_SPEED,
    puck: null,
    swings: 0,
    score: 0,
    lastPoints: null,
    phase: 'playing',
  };
}

/** The meter's speed after a number of swings. */
export function meterSpeedAfter(swings: number): number {
  return START_METER_SPEED * METER_SPEEDUP ** swings;
}

/** How high the puck flies for a meter position: the meter sets the height directly. */
export function puckPeak(meter: number): number {
  return Math.min(Math.max(meter, 0), 1);
}

/** Points for a puck that reached `height`: the highest mark at or below it, or 0. */
export function scoreForHeight(height: number): number {
  return MARKS.find((mark) => height >= mark.height)?.points ?? 0;
}

/** Moves the meter by `dt` seconds, bouncing off both ends. */
export function stepMeter(state: HighStrikerState, dt: number): void {
  let position = state.meter + state.meterDirection * state.meterSpeed * dt;
  // Bounce until the position is back on the meter, so a long step can't escape it.
  while (position > 1 || position < 0) {
    if (position > 1) {
      position = 2 - position;
      state.meterDirection = -1;
    } else {
      position = -position;
      state.meterDirection = 1;
    }
  }
  state.meter = position;
}

/** Swings the mallet at the meter's current position. Returns false if nothing swung. */
export function swing(state: HighStrikerState): boolean {
  if (state.phase !== 'playing' || state.puck || state.swings >= SWINGS_PER_ROUND) return false;
  state.puck = { height: 0, peak: puckPeak(state.meter), rising: true };
  state.swings += 1;
  state.meterSpeed = meterSpeedAfter(state.swings);
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: HighStrikerState, dt: number): void {
  if (state.phase !== 'playing') return;
  stepMeter(state, dt);

  const puck = state.puck;
  if (!puck) return;
  if (puck.rising) {
    puck.height = Math.min(puck.height + PUCK_SPEED * dt, puck.peak);
    if (puck.height >= puck.peak) {
      puck.rising = false;
      state.lastPoints = scoreForHeight(puck.peak);
      state.score += state.lastPoints;
    }
  } else {
    puck.height = Math.max(puck.height - PUCK_SPEED * dt, 0);
    if (puck.height === 0) {
      state.puck = null;
      if (state.swings >= SWINGS_PER_ROUND) state.phase = 'over';
    }
  }
}

function towerY(height: number): number {
  return TOWER.bottom - height * (TOWER.bottom - TOWER.top);
}

function draw(ctx: CanvasRenderingContext2D, state: HighStrikerState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // Tower and its marks.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(TOWER.x - 14, TOWER.top, 28, TOWER.bottom - TOWER.top);
  ctx.font = canvasFont('small', 'bold');
  ctx.textAlign = 'left';
  for (const mark of MARKS) {
    const y = towerY(mark.height);
    ctx.fillStyle = colors.muted;
    ctx.fillRect(TOWER.x - 22, y - 1, 44, 3);
    ctx.fillStyle = colors.text;
    ctx.fillText(`${mark.label}  ${mark.points}`, TOWER.x + 32, y + 5);
  }

  // Bell, lit when the puck reaches it.
  const rung = state.puck !== null && state.puck.height >= 1;
  ctx.fillStyle = rung ? colors.accent : colors.muted;
  ctx.beginPath();
  ctx.arc(TOWER.x, TOWER.top - 4, 26, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(TOWER.x - 30, TOWER.top - 6, 60, 8);

  // Puck.
  const puckHeight = state.puck?.height ?? 0;
  ctx.fillStyle = colors.danger;
  ctx.fillRect(TOWER.x - 18, towerY(puckHeight) - 10, 36, 14);

  // Base and mallet pad.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(TOWER.x - 70, TOWER.bottom, 140, 20);

  // Power meter.
  const meterLength = METER.bottom - METER.top;
  ctx.fillStyle = colors.surface;
  ctx.fillRect(METER.x, METER.top, METER.width, meterLength);
  ctx.fillStyle = colors.water;
  ctx.fillRect(
    METER.x,
    METER.bottom - state.meter * meterLength,
    METER.width,
    state.meter * meterLength,
  );
  ctx.fillStyle = colors.accent;
  ctx.fillRect(METER.x - 8, METER.bottom - state.meter * meterLength - 2, METER.width + 16, 4);
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.fillText('POWER', METER.x + METER.width / 2, METER.bottom + 22);

  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Swings ${state.swings}/${SWINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);
  if (state.lastPoints !== null) {
    ctx.fillStyle = colors.accent;
    ctx.fillText(`+${state.lastPoints}`, WIDTH - 16, 80);
  }

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Five swings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click or press Space to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const highStriker: CarnivalGame = {
  id: 'high-striker',
  name: 'High Striker',
  description: 'Time your swing on the power meter and ring the bell. It speeds up every swing.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const act = () => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        swing(state);
      }
    };
    const onDown = () => act();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      event.preventDefault();
      if (!event.repeat) act();
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKeyDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(highStriker.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  },
};

export default highStriker;
