import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const LANTERNS_PER_ROUND = 12;
export const FLAME_Y = HEIGHT / 2;
export const LANTERN_X = WIDTH / 2;
export const LANTERN_RADIUS = 26;
/** How far from the flame line, in pixels, each light still counts. */
export const WINDOWS = { perfect: 8, good: 24, ok: 50 } as const;
export const POINTS = { perfect: 50, good: 25, ok: 10, miss: 0 } as const;
/** Seconds between one lantern finishing and the next one setting off. */
const GAP = 0.6;
const SOAR_TIME = 1.4;
const FIREWORK_TIME = 1;
/** How high a lit lantern soars, by how close to the line it was lit. */
const SOAR_TO = { perfect: -80, good: 70, ok: 150, miss: -80 } as const;
const GRADE_LABELS = { perfect: 'Perfect', good: 'Good', ok: 'OK', miss: 'Missed' } as const;

export const ZODIAC = [
  'Rat',
  'Ox',
  'Tiger',
  'Rabbit',
  'Dragon',
  'Snake',
  'Horse',
  'Goat',
  'Monkey',
  'Rooster',
  'Dog',
  'Pig',
] as const;

export type ZodiacAnimal = (typeof ZODIAC)[number];
export type Grade = keyof typeof POINTS;

/** The zodiac animal for a year. 2020 was the Rat, and the cycle repeats every 12 years. */
export function zodiacAnimal(year: number): ZodiacAnimal {
  return ZODIAC[(((year - 2020) % 12) + 12) % 12];
}

export interface Lantern {
  y: number;
  /** Pixels per second upwards. */
  speed: number;
  zodiac: boolean;
}

export interface SoaringLantern {
  y: number;
  /** Where the lantern drifts to before it fades. */
  toY: number;
  lit: boolean;
  zodiac: boolean;
  age: number;
}

export interface Firework {
  x: number;
  y: number;
  age: number;
}

export interface LanternLiftState {
  animal: ZodiacAnimal;
  /** Which lantern of the round (0 to 11) is the zodiac lantern. */
  zodiacIndex: number;
  launched: number;
  current: Lantern | null;
  /** Seconds until the next lantern sets off. */
  wait: number;
  soaring: SoaringLantern[];
  fireworks: Firework[];
  score: number;
  /** Perfect lights in a row. */
  streak: number;
  last: { grade: Grade; points: number } | null;
  phase: 'playing' | 'over';
}

export interface LanternLiftOptions {
  year?: number;
  zodiacIndex?: number;
}

export function createState(options: LanternLiftOptions = {}): LanternLiftState {
  const year = options.year ?? new Date().getFullYear();
  const zodiacIndex = options.zodiacIndex ?? Math.floor(Math.random() * LANTERNS_PER_ROUND);
  return {
    animal: zodiacAnimal(year),
    zodiacIndex,
    launched: 0,
    current: null,
    wait: 0,
    soaring: [],
    fireworks: [],
    score: 0,
    streak: 0,
    last: null,
    phase: 'playing',
  };
}

/** Later lanterns rise faster. */
export function lanternSpeed(index: number): number {
  return 120 + index * 8;
}

export function gradeFor(distance: number): Grade {
  const d = Math.abs(distance);
  if (d <= WINDOWS.perfect) return 'perfect';
  if (d <= WINDOWS.good) return 'good';
  if (d <= WINDOWS.ok) return 'ok';
  return 'miss';
}

/**
 * Points for one light. `streak` counts this light: the second perfect in a
 * row scores ×2, the third ×3. The zodiac lantern scores double on top.
 */
export function pointsFor(grade: Grade, streak: number, zodiac: boolean): number {
  const multiplier = grade === 'perfect' ? Math.max(streak, 1) : 1;
  return POINTS[grade] * multiplier * (zodiac ? 2 : 1);
}

function finish(state: LanternLiftState, lantern: Lantern, grade: Grade) {
  state.streak = grade === 'perfect' ? state.streak + 1 : 0;
  const points = pointsFor(grade, state.streak, lantern.zodiac);
  state.score += points;
  state.last = { grade, points };
  state.soaring.push({
    y: lantern.y,
    toY: SOAR_TO[grade],
    lit: grade !== 'miss',
    zodiac: lantern.zodiac,
    age: 0,
  });
  if (grade === 'perfect') {
    state.fireworks.push(
      { x: WIDTH * 0.25, y: 110, age: 0 },
      { x: WIDTH * 0.75, y: 90, age: -0.2 },
    );
  }
  state.current = null;
  state.wait = GAP;
}

/** Lights the rising lantern. Returns its grade, or null if there is no lantern to light. */
export function light(state: LanternLiftState): Grade | null {
  const lantern = state.current;
  if (state.phase !== 'playing' || !lantern) return null;
  const grade = gradeFor(lantern.y - FLAME_Y);
  finish(state, lantern, grade);
  return grade;
}

/** Advances the game by `dt` seconds. */
export function step(state: LanternLiftState, dt: number): void {
  if (state.phase === 'over') return;

  if (state.current) {
    state.current.y -= state.current.speed * dt;
    // Too far past the flame line to light: it drifts away unlit.
    if (state.current.y < FLAME_Y - WINDOWS.ok) finish(state, state.current, 'miss');
  } else if (state.launched < LANTERNS_PER_ROUND) {
    state.wait -= dt;
    if (state.wait <= 0) {
      state.current = {
        y: HEIGHT + LANTERN_RADIUS,
        speed: lanternSpeed(state.launched),
        zodiac: state.launched === state.zodiacIndex,
      };
      state.launched += 1;
    }
  }

  for (const lantern of state.soaring) {
    lantern.age += dt;
    lantern.y += (lantern.toY - lantern.y) * Math.min(dt * 3, 1);
  }
  state.soaring = state.soaring.filter((l) => l.age < SOAR_TIME);

  for (const firework of state.fireworks) firework.age += dt;
  state.fireworks = state.fireworks.filter((f) => f.age < FIREWORK_TIME);

  if (
    state.launched === LANTERNS_PER_ROUND &&
    !state.current &&
    state.soaring.length === 0 &&
    state.fireworks.length === 0
  ) {
    state.phase = 'over';
  }
}

function drawLantern(
  ctx: CanvasRenderingContext2D,
  y: number,
  lit: boolean,
  zodiac: boolean,
  animal: ZodiacAnimal,
) {
  const { colors } = theme;
  const r = LANTERN_RADIUS;
  if (lit) {
    ctx.fillStyle = colors.accent;
    ctx.globalAlpha *= 0.35;
    ctx.beginPath();
    ctx.arc(LANTERN_X, y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha /= 0.35;
  }
  ctx.fillStyle = zodiac ? colors.accent : colors.stripeA;
  ctx.beginPath();
  ctx.ellipse(LANTERN_X, y, r, r * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = zodiac ? colors.stripeA : colors.accent;
  ctx.fillRect(LANTERN_X - r * 0.6, y - r * 1.3, r * 1.2, 6);
  ctx.fillRect(LANTERN_X - r * 0.6, y + r * 1.2 - 4, r * 1.2, 6);
  if (zodiac) {
    ctx.fillStyle = colors.background;
    ctx.font = canvasFont('small', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(animal, LANTERN_X, y + 5);
  }
}

function draw(ctx: CanvasRenderingContext2D, state: LanternLiftState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Fireworks: rings of sparks bursting outwards.
  const sparks = [colors.accent, colors.stripeA, colors.stripeB];
  for (const firework of state.fireworks) {
    if (firework.age < 0) continue;
    const t = firework.age / FIREWORK_TIME;
    ctx.globalAlpha = 1 - t;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const distance = 20 + t * 90;
      ctx.fillStyle = sparks[i % sparks.length];
      ctx.beginPath();
      ctx.arc(
        firework.x + Math.cos(angle) * distance,
        firework.y + Math.sin(angle) * distance,
        3,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // The flame line, with the perfect band picked out.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, FLAME_Y - WINDOWS.ok, WIDTH, WINDOWS.ok * 2);
  ctx.fillStyle = colors.danger;
  ctx.globalAlpha = 0.4;
  ctx.fillRect(0, FLAME_Y - WINDOWS.perfect, WIDTH, WINDOWS.perfect * 2);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, FLAME_Y);
  ctx.lineTo(WIDTH, FLAME_Y);
  ctx.stroke();

  for (const lantern of state.soaring) {
    ctx.globalAlpha = Math.max(0, 1 - lantern.age / SOAR_TIME);
    drawLantern(ctx, lantern.y, lantern.lit, lantern.zodiac, state.animal);
  }
  ctx.globalAlpha = 1;
  if (state.current) {
    drawLantern(ctx, state.current.y, false, state.current.zodiac, state.animal);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Lantern ${state.launched}/${LANTERNS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = colors.accent;
  ctx.fillText(`Year of the ${state.animal}`, WIDTH / 2, 30);
  if (state.last) {
    ctx.fillStyle = state.last.grade === 'miss' ? colors.muted : colors.text;
    const streak = state.last.grade === 'perfect' && state.streak > 1 ? ` ×${state.streak}` : '';
    const label =
      state.last.grade === 'miss'
        ? GRADE_LABELS.miss
        : `${GRADE_LABELS[state.last.grade]}${streak} +${state.last.points}`;
    ctx.fillText(label, WIDTH / 2, HEIGHT - 20);
  }

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`The sky is lit! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const lanternLift: CarnivalGame = {
  id: 'lantern-lift',
  name: 'Lantern Lift',
  description:
    'Light each paper lantern as it crosses the flame line. Perfect timing sets off fireworks.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const onDown = () => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        light(state);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(lanternLift.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default lanternLift;
