import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const BALLS_PER_ROUND = 6;
export const CLEAR_BONUS = 50;
/** Where every ball sits before it is thrown. */
export const LAUNCH = { x: 110, y: 380 } as const;
export const BALL_RADIUS = 8;
export const COCONUT_RADIUS = 20;
/** Downward pull on a ball in flight, in px/s². */
export const GRAVITY = 900;
/** Launch speed for each pixel the ball is dragged back, in px/s. */
export const POWER = 7;
/** The furthest a drag counts, in pixels, so the fastest throw is POWER * MAX_DRAG. */
export const MAX_DRAG = 130;
/** A coconut hit at this speed or faster falls off its post. Slower hits wobble it. */
export const KNOCK_OFF_SPEED = 550;
export const GROUND_Y = 440;
const WOBBLE_TIME = 0.8;
const FALL_TIME = 0.6;
/** Ball physics runs in steps no longer than this, so a fast ball can't skip a coconut. */
const MAX_SUBSTEP = 1 / 240;
const GRAB_RADIUS = 40;

const POSTS = [
  { x: 400, top: 330, points: 10 },
  { x: 560, top: 300, points: 20 },
  { x: 710, top: 270, points: 30 },
];

export interface Vector {
  x: number;
  y: number;
}

export interface Coconut {
  x: number;
  y: number;
  points: number;
  /** Seconds of wobble left after a soft hit. */
  wobble: number;
  knockedOff: boolean;
  /** Seconds since it was knocked off, for the fall animation. */
  falling: number;
}

export interface Ball extends Vector {
  vx: number;
  vy: number;
}

export interface CoconutShyState {
  coconuts: Coconut[];
  ball: Ball | null;
  ballsLeft: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): CoconutShyState {
  const coconuts = POSTS.map((post) => ({
    x: post.x,
    y: post.top - COCONUT_RADIUS,
    points: post.points,
    wobble: 0,
    knockedOff: false,
    falling: 0,
  }));
  return { coconuts, ball: null, ballsLeft: BALLS_PER_ROUND, score: 0, phase: 'playing' };
}

/**
 * The launch velocity for a drag from the ball to `drag` (relative to the
 * ball), slingshot style: the ball flies the opposite way, faster the further
 * it was pulled, up to MAX_DRAG.
 */
export function throwVelocity(drag: Vector): Vector {
  const length = Math.hypot(drag.x, drag.y);
  if (length === 0) return { x: 0, y: 0 };
  const pull = Math.min(length, MAX_DRAG);
  return { x: (-drag.x / length) * pull * POWER, y: (-drag.y / length) * pull * POWER };
}

/** Where a ball thrown from `from` at `velocity` is after `t` seconds. */
export function positionAt(from: Vector, velocity: Vector, t: number): Vector {
  return { x: from.x + velocity.x * t, y: from.y + velocity.y * t + 0.5 * GRAVITY * t * t };
}

export function isHit(ball: Vector, coconut: Coconut): boolean {
  if (coconut.knockedOff) return false;
  return Math.hypot(ball.x - coconut.x, ball.y - coconut.y) <= COCONUT_RADIUS + BALL_RADIUS;
}

/** A hit at KNOCK_OFF_SPEED or faster knocks the coconut off; a softer one wobbles it. */
export function isKnockOff(ball: Ball): boolean {
  return Math.hypot(ball.vx, ball.vy) >= KNOCK_OFF_SPEED;
}

/**
 * Throws a ball for a drag from the ball to `drag` (relative to the ball).
 * Returns false if nothing was thrown: a ball is still in the air, the round
 * is over, or the drag was too short to count.
 */
export function throwBall(state: CoconutShyState, drag: Vector): boolean {
  if (state.phase !== 'playing' || state.ball || state.ballsLeft === 0) return false;
  if (Math.hypot(drag.x, drag.y) < 5) return false;
  const velocity = throwVelocity(drag);
  state.ball = { x: LAUNCH.x, y: LAUNCH.y, vx: velocity.x, vy: velocity.y };
  state.ballsLeft -= 1;
  return true;
}

function hitCoconut(state: CoconutShyState, ball: Ball, coconut: Coconut): void {
  if (isKnockOff(ball)) {
    coconut.knockedOff = true;
    coconut.wobble = 0;
    state.score += coconut.points;
  } else {
    coconut.wobble = WOBBLE_TIME;
  }
}

function moveBall(state: CoconutShyState, dt: number): void {
  let remaining = dt;
  while (state.ball && remaining > 0) {
    const ball = state.ball;
    const h = Math.min(remaining, MAX_SUBSTEP);
    remaining -= h;
    ball.x += ball.vx * h;
    ball.y += ball.vy * h + 0.5 * GRAVITY * h * h;
    ball.vy += GRAVITY * h;
    const coconut = state.coconuts.find((c) => isHit(ball, c));
    if (coconut) {
      hitCoconut(state, ball, coconut);
      state.ball = null;
    } else if (ball.y > GROUND_Y || ball.x > WIDTH + 20 || ball.x < -20) {
      state.ball = null;
    }
  }
}

/** Advances the game by `dt` seconds. */
export function step(state: CoconutShyState, dt: number): void {
  for (const coconut of state.coconuts) {
    coconut.wobble = Math.max(0, coconut.wobble - dt);
    if (coconut.knockedOff) coconut.falling += dt;
  }
  if (state.phase !== 'playing') return;

  moveBall(state, dt);

  const cleared = state.coconuts.every((c) => c.knockedOff);
  if (cleared) {
    state.score += CLEAR_BONUS;
    state.ball = null;
    state.phase = 'over';
  } else if (state.ballsLeft === 0 && !state.ball) {
    state.phase = 'over';
  }
}

function draw(ctx: CanvasRenderingContext2D, state: CoconutShyState, drag: Vector | null) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  ctx.fillStyle = colors.surface;
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);

  ctx.textAlign = 'center';
  ctx.font = canvasFont('small', 'bold');
  for (const post of POSTS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(post.x - 5, post.top, 10, GROUND_Y - post.top);
    ctx.fillStyle = colors.muted;
    ctx.fillText(`${post.points}`, post.x, GROUND_Y + 20);
  }

  for (const coconut of state.coconuts) {
    const fall = Math.min(coconut.falling / FALL_TIME, 1);
    const x = coconut.x + (coconut.knockedOff ? fall * 40 : 0);
    const y = coconut.knockedOff
      ? coconut.y + fall * fall * (GROUND_Y - COCONUT_RADIUS - coconut.y)
      : coconut.y;
    const tilt = coconut.knockedOff
      ? fall * 2
      : Math.sin(coconut.wobble * 30) * 0.3 * (coconut.wobble / WOBBLE_TIME);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = colors.wood;
    ctx.beginPath();
    ctx.arc(0, 0, COCONUT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.background;
    for (const eye of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.arc(eye, -8 + Math.abs(eye) / 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // The aim guide while dragging: where the throw would go.
  if (drag && !state.ball && state.phase === 'playing') {
    const velocity = throwVelocity(drag);
    ctx.fillStyle = colors.muted;
    for (let t = 0.05; t < 1.2; t += 0.05) {
      const point = positionAt(LAUNCH, velocity, t);
      if (point.y > GROUND_Y) break;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The ball waiting to be thrown, pulled back while dragging.
  if (!state.ball && state.ballsLeft > 0 && state.phase === 'playing') {
    const pull = drag ? Math.min(Math.hypot(drag.x, drag.y), MAX_DRAG) : 0;
    const length = drag ? Math.hypot(drag.x, drag.y) || 1 : 1;
    const bx = LAUNCH.x + (drag ? (drag.x / length) * pull : 0);
    const by = LAUNCH.y + (drag ? (drag.y / length) * pull : 0);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(LAUNCH.x, LAUNCH.y);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = colors.text;
    ctx.beginPath();
    ctx.arc(bx, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state.ball) {
    ctx.fillStyle = colors.text;
    ctx.beginPath();
    ctx.arc(state.ball.x, state.ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Balls ${state.ballsLeft}/${BALLS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    const cleared = state.coconuts.every((c) => c.knockedOff);
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const headline = cleared ? `All down! +${CLEAR_BONUS} bonus` : 'Out of balls!';
    ctx.fillText(`${headline} You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const coconutShy: CarnivalGame = {
  id: 'coconut-shy',
  name: 'Coconut Shy',
  description: 'Drag back and let fly: knock the coconuts off their posts in six balls.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    let dragging = false;
    let drag: Vector | null = null;

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const dragFrom = (event: PointerEvent) => {
      const point = toCanvas(event);
      return { x: point.x - LAUNCH.x, y: point.y - LAUNCH.y };
    };
    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
        return;
      }
      const from = dragFrom(event);
      if (!state.ball && Math.hypot(from.x, from.y) <= GRAB_RADIUS) {
        dragging = true;
        drag = from;
      }
    };
    const onMove = (event: PointerEvent) => {
      if (dragging) drag = dragFrom(event);
    };
    const onUp = (event: PointerEvent) => {
      if (!dragging) return;
      throwBall(state, dragFrom(event));
      dragging = false;
      drag = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(coconutShy.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, drag);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  },
};

export default coconutShy;
