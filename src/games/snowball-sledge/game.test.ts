import { describe, expect, it } from 'vitest';
import {
  BASE_SPEED,
  LANE,
  PRESENT_POINTS,
  RUN_SECONDS,
  SLEDGE_RADIUS,
  SLOW_FACTOR,
  SLOW_SECONDS,
  createCourse,
  createState,
  currentSpeed,
  distanceBonus,
  score,
  step,
  type Item,
} from './game';

function itemAhead(kind: Item['kind'], x: number, y: number): Item {
  return { kind, x, y, radius: kind === 'present' ? 14 : 18, variant: 0, taken: false };
}

describe('snowball sledge', () => {
  it('starts in the middle of the lane with nothing scored', () => {
    const state = createState();
    expect(state.x).toBe((LANE.left + LANE.right) / 2);
    expect(score(state)).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('lays out the same lane for the same seed', () => {
    expect(createCourse(7)).toEqual(createCourse(7));
    expect(createCourse(7)).not.toEqual(createCourse(8));
  });

  it('keeps every present and snowman inside the lane', () => {
    for (const item of createCourse(3)) {
      expect(item.x - item.radius).toBeGreaterThanOrEqual(LANE.left);
      expect(item.x + item.radius).toBeLessThanOrEqual(LANE.right);
    }
  });

  it('steers left and right', () => {
    const state = createState();
    state.items = [];
    const start = state.x;
    state.steer = -1;
    step(state, 0.1);
    expect(state.x).toBeLessThan(start);
    state.steer = 1;
    step(state, 0.2);
    expect(state.x).toBeGreaterThan(start);
  });

  it('cannot steer out of the lane on either side', () => {
    const state = createState();
    state.items = [];
    state.steer = -1;
    for (let i = 0; i < 40; i++) step(state, 0.05);
    expect(state.x).toBe(LANE.left + SLEDGE_RADIUS);
    state.steer = 1;
    for (let i = 0; i < 80; i++) step(state, 0.05);
    expect(state.x).toBe(LANE.right - SLEDGE_RADIUS);
  });

  it('collects a present for 10 points', () => {
    const state = createState();
    state.items = [itemAhead('present', state.x, 10)];
    step(state, 0.1);
    expect(state.presents).toBe(1);
    expect(state.items[0].taken).toBe(true);
    expect(score(state)).toBe(PRESENT_POINTS + distanceBonus(state.distance));
  });

  it('misses a present at the other side of the lane', () => {
    const state = createState();
    state.items = [itemAhead('present', LANE.left + 14, 10)];
    step(state, 0.1);
    expect(state.presents).toBe(0);
  });

  it('slows the sledge for 2 seconds after hitting a snowman, with a spray of snow', () => {
    const state = createState();
    state.items = [itemAhead('snowman', state.x, 10)];
    step(state, 0.1);
    expect(state.slowedFor).toBe(SLOW_SECONDS);
    expect(state.sprays).toHaveLength(1);
    expect(currentSpeed(state)).toBeCloseTo((BASE_SPEED + 0.4) * SLOW_FACTOR);
    expect(state.presents).toBe(0);

    step(state, 1.9);
    expect(state.slowedFor).toBeGreaterThan(0);
    step(state, 0.2);
    expect(state.slowedFor).toBe(0);
    expect(currentSpeed(state)).toBeCloseTo(BASE_SPEED + 4 * state.elapsed);
  });

  it('speeds up gently the longer the run goes', () => {
    const state = createState();
    state.items = [];
    const early = currentSpeed(state);
    step(state, 30);
    expect(currentSpeed(state)).toBeGreaterThan(early);
  });

  it('gives one bonus point per 100 px of distance', () => {
    expect(distanceBonus(0)).toBe(0);
    expect(distanceBonus(99)).toBe(0);
    expect(distanceBonus(250)).toBe(2);
    const state = createState();
    state.items = [];
    step(state, 1);
    expect(score(state)).toBe(Math.floor(state.distance / 100));
  });

  it('ends the run after 60 seconds and stops moving', () => {
    const state = createState();
    state.items = [];
    step(state, RUN_SECONDS - 1);
    expect(state.phase).toBe('playing');
    step(state, 5);
    expect(state.phase).toBe('over');
    expect(state.elapsed).toBe(RUN_SECONDS);
    const distance = state.distance;
    step(state, 1);
    expect(state.distance).toBe(distance);
  });
});
