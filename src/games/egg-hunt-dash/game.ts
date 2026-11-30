import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** The hedge maze, seen from above: `#` is hedge, `.` is path. */
export const MAZE = [
  '###################',
  '#.......#.........#',
  '#.###.#.#.#####.#.#',
  '#.#...#...#.....#.#',
  '#.#.#######.#####.#',
  '#...#.....#.......#',
  '###.#.###.#.###.###',
  '#.....#...#...#...#',
  '#.#####.#####.#.#.#',
  '#.......#.......#.#',
  '###################',
] as const;

export const COLS = MAZE[0].length;
export const ROWS = MAZE.length;
export const START = { col: 1, row: 1 } as const;
export const ROUND_SECONDS = 60;
export const PLAIN_EGGS = 7;
export const PLAIN_POINTS = 10;
export const GOLD_POINTS = 100;
/** Seconds between steps while a direction key is held. */
export const MOVE_INTERVAL = 0.12;

const CELL = 40;
const MAZE_X = (WIDTH - COLS * CELL) / 2;
const MAZE_Y = 48;

export type Direction = 'up' | 'down' | 'left' | 'right';

const DELTAS: Record<Direction, { col: number; row: number }> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};

export interface Cell {
  col: number;
  row: number;
}

export interface Egg extends Cell {
  gold: boolean;
}

export interface EggHuntState {
  player: Cell;
  eggs: Egg[];
  timeLeft: number;
  /** Seconds until a held key moves the player again. */
  moveCooldown: number;
  score: number;
  phase: 'playing' | 'over';
}

export function isHedge(col: number, row: number): boolean {
  return MAZE[row]?.[col] !== '.';
}

/** A small seeded random number generator (mulberry32), returning [0, 1). */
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

/** Hides one gold egg and the plain eggs on distinct path cells, away from the start. */
export function placeEggs(seed: number): Egg[] {
  const random = seededRandom(seed);
  const open: Cell[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (!isHedge(col, row) && !(col === START.col && row === START.row)) {
        open.push({ col, row });
      }
    }
  }
  const eggs: Egg[] = [];
  for (let i = 0; i <= PLAIN_EGGS; i++) {
    const [cell] = open.splice(Math.floor(random() * open.length), 1);
    eggs.push({ ...cell, gold: i === 0 });
  }
  return eggs;
}

export function createState(seed: number): EggHuntState {
  return {
    player: { ...START },
    eggs: placeEggs(seed),
    timeLeft: ROUND_SECONDS,
    moveCooldown: 0,
    score: 0,
    phase: 'playing',
  };
}

export function scoreForEgg(egg: Egg): number {
  return egg.gold ? GOLD_POINTS : PLAIN_POINTS;
}

/**
 * Moves the player one cell, unless a hedge is in the way, and collects any egg
 * there. Returns false if the player didn't move.
 */
export function move(state: EggHuntState, direction: Direction): boolean {
  if (state.phase !== 'playing') return false;
  const col = state.player.col + DELTAS[direction].col;
  const row = state.player.row + DELTAS[direction].row;
  if (isHedge(col, row)) return false;
  state.player = { col, row };
  const found = state.eggs.findIndex((egg) => egg.col === col && egg.row === row);
  if (found >= 0) {
    state.score += scoreForEgg(state.eggs[found]);
    state.eggs.splice(found, 1);
  }
  return true;
}

/** Advances the game by `dt` seconds, stepping the player while a direction is held. */
export function step(state: EggHuntState, dt: number, held?: Direction): void {
  if (state.phase !== 'playing') return;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft === 0) {
    state.phase = 'over';
    return;
  }
  state.moveCooldown = Math.max(0, state.moveCooldown - dt);
  if (held && state.moveCooldown === 0) {
    move(state, held);
    state.moveCooldown = MOVE_INTERVAL;
  }
  if (!held) state.moveCooldown = 0;
}

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

const PLAIN_EGG_COLORS = [theme.colors.water, theme.colors.muted, theme.colors.stripeB];

function centre(cell: Cell) {
  return { x: MAZE_X + cell.col * CELL + CELL / 2, y: MAZE_Y + cell.row * CELL + CELL / 2 };
}

function draw(ctx: CanvasRenderingContext2D, state: EggHuntState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = MAZE_X + col * CELL;
      const y = MAZE_Y + row * CELL;
      if (isHedge(col, row)) {
        ctx.fillStyle = colors.muted;
        ctx.fillRect(x, y, CELL, CELL);
        ctx.fillStyle = colors.surface;
        ctx.fillRect(x + 6, y + 6, CELL - 12, CELL - 12);
      } else {
        ctx.fillStyle = colors.surface;
        ctx.globalAlpha = 0.4;
        ctx.fillRect(x, y, CELL, CELL);
        ctx.globalAlpha = 1;
      }
    }
  }

  state.eggs.forEach((egg, i) => {
    const { x, y } = centre(egg);
    ctx.fillStyle = egg.gold ? colors.accent : PLAIN_EGG_COLORS[i % PLAIN_EGG_COLORS.length];
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = egg.gold ? colors.stripeB : colors.stripeA;
    ctx.fillRect(x - 9, y - 2, 18, 4);
  });

  const player = centre(state.player);
  ctx.fillStyle = colors.stripeB;
  ctx.beginPath();
  ctx.ellipse(player.x - 6, player.y - 14, 4, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(player.x + 6, player.y - 14, 4, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(player.x, player.y + 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.arc(player.x, player.y + 4, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, MAZE_X, 32);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${Math.ceil(state.timeLeft)}`, WIDTH - MAZE_X, 32);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Time's up! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click or press Space to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

/** A fresh seed for each round, so the eggs move between rounds. */
function newSeed() {
  return Math.floor(Math.random() * 2 ** 32);
}

export const eggHuntDash: CarnivalGame = {
  id: 'egg-hunt-dash',
  name: 'Egg Hunt Dash',
  description: 'Race round the hedge maze and find the painted eggs before time runs out.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState(newSeed());
    let scoreRecorded = false;
    const held: Direction[] = [];

    const restart = () => {
      state = createState(newSeed());
      scoreRecorded = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (direction) {
        event.preventDefault();
        if (!held.includes(direction)) held.push(direction);
      } else if (event.key === ' ' && state.phase === 'over') {
        event.preventDefault();
        restart();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const direction = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      const index = direction ? held.indexOf(direction) : -1;
      if (index >= 0) held.splice(index, 1);
    };
    const onDown = () => {
      if (state.phase === 'over') restart();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't eat the clock.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt, held[held.length - 1]);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(eggHuntDash.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default eggHuntDash;
