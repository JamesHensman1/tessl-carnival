import { describe, expect, it } from 'vitest';
import {
  COLS,
  GOLD_POINTS,
  MAZE,
  MOVE_INTERVAL,
  PLAIN_EGGS,
  PLAIN_POINTS,
  ROUND_SECONDS,
  ROWS,
  START,
  createState,
  isHedge,
  move,
  placeEggs,
  step,
  type Cell,
} from './game';

describe('egg hunt dash', () => {
  it('starts at the maze entrance with a full clock and no score', () => {
    const state = createState(1);
    expect(state.player).toEqual(START);
    expect(state.timeLeft).toBe(ROUND_SECONDS);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('has a rectangular maze walled in by hedges', () => {
    for (const row of MAZE) expect(row).toHaveLength(COLS);
    for (let col = 0; col < COLS; col++) {
      expect(isHedge(col, 0)).toBe(true);
      expect(isHedge(col, ROWS - 1)).toBe(true);
    }
    for (let row = 0; row < ROWS; row++) {
      expect(isHedge(0, row)).toBe(true);
      expect(isHedge(COLS - 1, row)).toBe(true);
    }
  });

  it('can reach every path cell from the start', () => {
    const seen = new Set([`${START.col},${START.row}`]);
    const queue: Cell[] = [{ ...START }];
    while (queue.length > 0) {
      const { col, row } = queue.shift()!;
      for (const [dc, dr] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const key = `${col + dc},${row + dr}`;
        if (!isHedge(col + dc, row + dr) && !seen.has(key)) {
          seen.add(key);
          queue.push({ col: col + dc, row: row + dr });
        }
      }
    }
    const paths = MAZE.join('')
      .split('')
      .filter((c) => c === '.').length;
    expect(seen.size).toBe(paths);
  });

  it('moves along the path', () => {
    const state = createState(1);
    state.eggs = [];
    expect(move(state, 'right')).toBe(true);
    expect(state.player).toEqual({ col: START.col + 1, row: START.row });
  });

  it('is blocked by hedges', () => {
    const state = createState(1);
    state.eggs = [];
    expect(move(state, 'up')).toBe(false);
    expect(move(state, 'left')).toBe(false);
    expect(state.player).toEqual(START);
  });

  it('collects a plain egg for 10 points', () => {
    const state = createState(1);
    state.eggs = [{ col: 2, row: 1, gold: false }];
    move(state, 'right');
    expect(state.score).toBe(PLAIN_POINTS);
    expect(state.eggs).toHaveLength(0);
  });

  it('collects the gold egg for 100 points', () => {
    const state = createState(1);
    state.eggs = [{ col: 1, row: 2, gold: true }];
    move(state, 'down');
    expect(state.score).toBe(GOLD_POINTS);
    expect(state.eggs).toHaveLength(0);
  });

  it('places one gold egg and the plain eggs on distinct path cells', () => {
    const eggs = placeEggs(42);
    expect(eggs).toHaveLength(PLAIN_EGGS + 1);
    expect(eggs.filter((egg) => egg.gold)).toHaveLength(1);
    const cells = new Set(eggs.map((egg) => `${egg.col},${egg.row}`));
    expect(cells.size).toBe(eggs.length);
    expect(cells.has(`${START.col},${START.row}`)).toBe(false);
    for (const egg of eggs) expect(isHedge(egg.col, egg.row)).toBe(false);
  });

  it('places eggs the same way for the same seed, and differently for another', () => {
    expect(placeEggs(7)).toEqual(placeEggs(7));
    expect(placeEggs(7)).not.toEqual(placeEggs(8));
  });

  it('steps the player while a direction is held', () => {
    const state = createState(1);
    state.eggs = [];
    step(state, 0.01, 'right');
    expect(state.player.col).toBe(START.col + 1);
    step(state, MOVE_INTERVAL / 2, 'right');
    expect(state.player.col).toBe(START.col + 1);
    step(state, MOVE_INTERVAL, 'right');
    expect(state.player.col).toBe(START.col + 2);
  });

  it('ends the round when the timer runs out', () => {
    const state = createState(1);
    step(state, ROUND_SECONDS - 1);
    expect(state.phase).toBe('playing');
    step(state, 1);
    expect(state.timeLeft).toBe(0);
    expect(state.phase).toBe('over');
  });

  it('cannot move once the round is over', () => {
    const state = createState(1);
    state.eggs = [];
    step(state, ROUND_SECONDS);
    expect(move(state, 'right')).toBe(false);
    expect(state.player).toEqual(START);
  });
});
