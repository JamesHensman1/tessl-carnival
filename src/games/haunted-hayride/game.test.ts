import { describe, expect, it } from 'vitest';
import {
  BOO_GHOST_PENALTY,
  GHOST_LIFE,
  GHOST_POINTS,
  RIDE_SECONDS,
  SPAWN_DISTANCE,
  START_SPEED,
  createState,
  spawnGhost,
  speedAt,
  step,
  zap,
  type Ghost,
} from './game';

const ghost = (kind: Ghost['kind'], x = 100, y = 200): Ghost => ({ x, y, kind, age: 0 });

describe('haunted hayride', () => {
  it('starts at the start speed with no score and no ghosts', () => {
    const state = createState();
    expect(state.score).toBe(0);
    expect(state.speed).toBe(START_SPEED);
    expect(state.ghosts).toHaveLength(0);
    expect(state.phase).toBe('playing');
  });

  it('zaps a ghost for 10 points and removes it', () => {
    const state = createState();
    state.ghosts = [ghost('ghost')];
    expect(zap(state, 105, 195)).toBe(GHOST_POINTS);
    expect(state.score).toBe(10);
    expect(state.ghosts).toHaveLength(0);
  });

  it('takes 20 points for zapping a boo-ghost', () => {
    const state = createState();
    state.score = 50;
    state.ghosts = [ghost('boo-ghost')];
    expect(zap(state, 100, 200)).toBe(-BOO_GHOST_PENALTY);
    expect(state.score).toBe(30);
    expect(state.ghosts).toHaveLength(0);
  });

  it('never lets the score drop below zero', () => {
    const state = createState();
    state.score = 10;
    state.ghosts = [ghost('boo-ghost')];
    zap(state, 100, 200);
    expect(state.score).toBe(0);
  });

  it('misses when the lantern is not on a ghost', () => {
    const state = createState();
    state.ghosts = [ghost('ghost')];
    expect(zap(state, 300, 200)).toBeUndefined();
    expect(state.score).toBe(0);
    expect(state.ghosts).toHaveLength(1);
  });

  it('speeds the cart up along the track', () => {
    const state = createState();
    step(state, 10);
    expect(state.speed).toBe(speedAt(10));
    expect(state.speed).toBeGreaterThan(START_SPEED);
    const before = state.speed;
    step(state, 10);
    expect(state.speed).toBeGreaterThan(before);
  });

  it('pops ghosts out more often as the cart speeds up', () => {
    const early = createState();
    step(early, 2);

    const late = createState();
    step(late, 38);
    late.ghosts = [];
    late.untilSpawn = SPAWN_DISTANCE;
    step(late, 2);

    expect(late.ghosts.length).toBeGreaterThan(early.ghosts.length);
  });

  it('lets a ghost duck back in after a moment', () => {
    const state = createState();
    state.untilSpawn = Infinity;
    state.ghosts = [ghost('ghost')];
    step(state, GHOST_LIFE + 0.01);
    expect(state.ghosts).toHaveLength(0);
  });

  it('spawns the same ghosts from the same seed', () => {
    const a = createState(42);
    const b = createState(42);
    const spawnedA = Array.from({ length: 20 }, () => spawnGhost(a));
    const spawnedB = Array.from({ length: 20 }, () => spawnGhost(b));
    expect(spawnedA).toEqual(spawnedB);
    expect(spawnedA.some((g) => g.kind === 'ghost')).toBe(true);
    expect(spawnedA.some((g) => g.kind === 'boo-ghost')).toBe(true);
    expect(spawnedA.some((g) => g.x < 400)).toBe(true);
    expect(spawnedA.some((g) => g.x > 400)).toBe(true);
  });

  it('ends the ride after 45 seconds', () => {
    const state = createState();
    step(state, RIDE_SECONDS - 1);
    expect(state.phase).toBe('playing');
    step(state, 1);
    expect(state.phase).toBe('over');
    expect(state.elapsed).toBe(RIDE_SECONDS);
    expect(state.ghosts).toHaveLength(0);
  });

  it('cannot zap once the ride is over', () => {
    const state = createState();
    step(state, RIDE_SECONDS);
    state.ghosts = [ghost('ghost')];
    expect(zap(state, 100, 200)).toBeUndefined();
    expect(state.score).toBe(0);
  });
});
