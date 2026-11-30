import { describe, expect, it } from 'vitest';
import {
  DARTS_PER_ROUND,
  DART_SPEED,
  GOLDEN_SCORE,
  GOLDEN_TICKETS,
  GRAVITY,
  POP_SCORE,
  THROWER,
  createState,
  isHit,
  moveDart,
  step,
  throwDart,
  type Balloon,
} from './game';

const balloon: Balloon = { homeX: 400, x: 400, y: 200, drift: 0, golden: false, popped: false };

describe('balloon darts', () => {
  it('starts with a full hand of darts and no score', () => {
    const state = createState(1);
    expect(state.dartsLeft).toBe(DARTS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.balloons.every((b) => !b.popped)).toBe(true);
  });

  it('hides the same golden tickets for the same seed', () => {
    const golden = (seed: number) =>
      createState(seed)
        .balloons.map((b, i) => (b.golden ? i : -1))
        .filter((i) => i >= 0);
    expect(golden(42)).toHaveLength(GOLDEN_TICKETS);
    expect(golden(42)).toEqual(golden(42));
    expect(golden(42)).not.toEqual(golden(7));
  });

  it('uses one dart per throw', () => {
    const state = createState(1);
    expect(throwDart(state, 400, 0)).toBe(true);
    expect(state.dartsLeft).toBe(DARTS_PER_ROUND - 1);
    expect(state.darts).toHaveLength(1);
  });

  it('throws a dart straight up at full speed when aimed straight up', () => {
    const state = createState(1);
    throwDart(state, THROWER.x, 0);
    expect(state.darts[0]).toMatchObject({ x: THROWER.x, y: THROWER.y, vx: 0, vy: -DART_SPEED });
  });

  it('flies in an arc that falls below the line it was aimed along', () => {
    const dart = { x: 0, y: 300, vx: 400, vy: -300 };
    moveDart(dart, 1);
    expect(dart.x).toBe(400);
    // The straight line would reach y = 0; gravity pulls it down by GRAVITY / 2.
    expect(dart.y).toBe(GRAVITY / 2);
    expect(dart.vy).toBe(-300 + GRAVITY);
  });

  it('lands the same place however the flight is split into steps', () => {
    const once = { x: 0, y: 300, vx: 400, vy: -300 };
    const split = { ...once };
    moveDart(once, 0.5);
    for (let i = 0; i < 10; i++) moveDart(split, 0.05);
    expect(split.x).toBeCloseTo(once.x);
    expect(split.y).toBeCloseTo(once.y);
  });

  it('pops a balloon it hits and scores 10', () => {
    const state = createState(1);
    state.balloons = [{ ...balloon }];
    state.darts = [{ x: balloon.x, y: balloon.y + 5, vx: 0, vy: 0 }];
    step(state, 0);
    expect(state.score).toBe(POP_SCORE);
    expect(state.balloons[0].popped).toBe(true);
    expect(state.darts).toHaveLength(0);
  });

  it('scores 50 for a balloon hiding a golden ticket', () => {
    const state = createState(1);
    state.balloons = [{ ...balloon, golden: true }];
    state.darts = [{ x: balloon.x, y: balloon.y, vx: 0, vy: 0 }];
    step(state, 0);
    expect(state.score).toBe(GOLDEN_SCORE);
    expect(state.pops[0].points).toBe(GOLDEN_SCORE);
  });

  it('flies through a popped balloon', () => {
    const popped = { ...balloon, popped: true };
    expect(isHit({ x: popped.x, y: popped.y, vx: 0, vy: 0 }, popped)).toBe(false);
  });

  it('drifts balloons that drift, and holds the others still', () => {
    const state = createState(1);
    state.balloons = [
      { ...balloon, drift: 30 },
      { ...balloon, drift: 0 },
    ];
    step(state, 1);
    expect(state.balloons[0].x).not.toBe(balloon.homeX);
    expect(Math.abs(state.balloons[0].x - balloon.homeX)).toBeLessThanOrEqual(30);
    expect(state.balloons[1].x).toBe(balloon.homeX);
  });

  it('ends the round after 10 darts once the last one has landed', () => {
    const state = createState(1);
    state.balloons = [];
    for (let i = 0; i < DARTS_PER_ROUND; i++) expect(throwDart(state, 400, 0)).toBe(true);
    expect(throwDart(state, 400, 0)).toBe(false);
    expect(state.dartsLeft).toBe(0);
    step(state, 0.1);
    expect(state.phase).toBe('playing');
    for (let i = 0; i < 100 && state.phase === 'playing'; i++) step(state, 0.05);
    expect(state.phase).toBe('over');
    expect(state.darts).toHaveLength(0);
  });
});
