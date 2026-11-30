import { describe, expect, it } from 'vitest';
import {
  MARKS,
  PUCK_SPEED,
  START_METER_SPEED,
  SWINGS_PER_ROUND,
  createState,
  meterSpeedAfter,
  puckPeak,
  scoreForHeight,
  step,
  stepMeter,
  swing,
  type HighStrikerState,
} from './game';

/** Steps until the puck in flight has landed. */
function land(state: HighStrikerState) {
  for (let i = 0; i < 1000 && state.puck; i++) step(state, 0.05);
}

describe('high striker', () => {
  it('starts with an empty meter, no swings and no score', () => {
    const state = createState();
    expect(state.meter).toBe(0);
    expect(state.meterSpeed).toBe(START_METER_SPEED);
    expect(state.swings).toBe(0);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('sweeps the meter up, then bounces back down off the top', () => {
    const state = createState();
    stepMeter(state, 0.5);
    expect(state.meter).toBeCloseTo(0.4);
    expect(state.meterDirection).toBe(1);
    stepMeter(state, 1);
    expect(state.meter).toBeCloseTo(0.8);
    expect(state.meterDirection).toBe(-1);
  });

  it('keeps the meter on its scale even after a long step', () => {
    const state = createState();
    stepMeter(state, 7.3);
    expect(state.meter).toBeGreaterThanOrEqual(0);
    expect(state.meter).toBeLessThanOrEqual(1);
  });

  it('speeds the meter up after every swing', () => {
    const state = createState();
    let previous = state.meterSpeed;
    for (let i = 0; i < SWINGS_PER_ROUND; i++) {
      swing(state);
      expect(state.meterSpeed).toBeGreaterThan(previous);
      expect(state.meterSpeed).toBe(meterSpeedAfter(i + 1));
      previous = state.meterSpeed;
      land(state);
    }
  });

  it('sends the puck as high as the meter was when you swung', () => {
    const state = createState();
    state.meter = 0.65;
    expect(swing(state)).toBe(true);
    expect(state.puck?.peak).toBe(0.65);
    expect(puckPeak(1.2)).toBe(1);
    expect(puckPeak(-0.1)).toBe(0);
  });

  it('scores by height, with the bell worth the most', () => {
    expect(scoreForHeight(1)).toBe(100);
    expect(scoreForHeight(0.85)).toBe(50);
    expect(scoreForHeight(0.6)).toBe(30);
    expect(scoreForHeight(0.45)).toBe(20);
    expect(scoreForHeight(0.2)).toBe(10);
    expect(scoreForHeight(0.1)).toBe(0);
    const bell = scoreForHeight(1);
    expect(MARKS.every((mark) => mark.points <= bell)).toBe(true);
  });

  it('scores a swing once the puck reaches its peak', () => {
    const state = createState();
    state.meter = 1;
    swing(state);
    step(state, 1 / PUCK_SPEED);
    expect(state.score).toBe(100);
    expect(state.lastPoints).toBe(100);
    land(state);
    expect(state.score).toBe(100);
    expect(state.puck).toBeNull();
  });

  it('ignores a swing while the puck is still in flight', () => {
    const state = createState();
    swing(state);
    expect(swing(state)).toBe(false);
    expect(state.swings).toBe(1);
  });

  it('ends the round after 5 swings, once the last puck lands', () => {
    const state = createState();
    for (let i = 0; i < SWINGS_PER_ROUND - 1; i++) {
      swing(state);
      land(state);
      expect(state.phase).toBe('playing');
    }
    state.meter = 0.5;
    swing(state);
    expect(state.phase).toBe('playing');
    land(state);
    expect(state.swings).toBe(5);
    expect(state.phase).toBe('over');
    expect(swing(state)).toBe(false);
  });
});
