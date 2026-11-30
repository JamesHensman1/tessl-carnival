import { describe, expect, it } from 'vitest';
import {
  CONVEYOR_Y,
  HAND,
  HIT_POINTS,
  PIES,
  ROUND_PIES,
  TARGET_RADIUS,
  createState,
  fling,
  land,
  pickUp,
  splatHits,
  step,
  type PieTossState,
  type PieType,
  type Target,
} from './game';

const target: Target = { kind: 'turkey', x: 400, y: 150 };

/** A state holding one pie of the given type, with a single still target. */
function holding(type: PieType): PieTossState {
  const state = createState(() => 0);
  state.targets = [{ ...target }];
  state.conveyor = [];
  state.held = type;
  return state;
}

/** Flings the held pie straight up from the hand and returns how far it went in `dt`. */
function distanceFlown(type: PieType, dt: number): number {
  const state = holding(type);
  fling(state, HAND.x, 0);
  step(state, dt);
  return HAND.y - state.flying[0].y;
}

describe('pie toss', () => {
  it('starts a round with 12 pies, no score and no combo', () => {
    const state = createState();
    expect(state.piesLeft).toBe(ROUND_PIES);
    expect(ROUND_PIES).toBe(12);
    expect(state.score).toBe(0);
    expect(state.combo).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.conveyor.length).toBeGreaterThan(0);
  });

  it('picks up the pie under the click and takes it off the conveyor', () => {
    const state = createState(() => 0.9);
    const pie = state.conveyor[0];
    expect(pickUp(state, pie.x, CONVEYOR_Y)).toBe(true);
    expect(state.held).toBe('pecan');
    expect(state.conveyor).not.toContain(pie);
  });

  it('picks up nothing when the click misses every pie', () => {
    const state = createState();
    expect(pickUp(state, 400, 100)).toBe(false);
    expect(state.held).toBeNull();
  });

  it('cannot fling without a pie in hand', () => {
    const state = createState();
    expect(fling(state, 400, 100)).toBe(false);
    expect(state.piesLeft).toBe(ROUND_PIES);
  });

  it('uses one pie per fling', () => {
    const state = holding('cream');
    expect(fling(state, 400, 100)).toBe(true);
    expect(state.held).toBeNull();
    expect(state.piesLeft).toBe(ROUND_PIES - 1);
    expect(state.flying).toHaveLength(1);
  });

  it('flies a cream pie at its slow speed and a pecan pie at its fast speed', () => {
    expect(distanceFlown('cream', 0.1)).toBeCloseTo(PIES.cream.speed * 0.1);
    expect(distanceFlown('pecan', 0.1)).toBeCloseTo(PIES.pecan.speed * 0.1);
    expect(PIES.pecan.speed).toBeGreaterThan(PIES.cream.speed);
  });

  it('lands a pecan pie sooner than a cream pie thrown at the same spot', () => {
    const cream = holding('cream');
    const pecan = holding('pecan');
    fling(cream, target.x, target.y);
    fling(pecan, target.x, target.y);
    step(cream, 0.5);
    step(pecan, 0.5);
    expect(pecan.flying).toHaveLength(0);
    expect(cream.flying).toHaveLength(1);
  });

  it('splats a cream pie wide and a pecan pie small', () => {
    expect(PIES.cream.splatRadius).toBeGreaterThan(PIES.pecan.splatRadius);
    // Landing 70 px to the side: the cream splat reaches the target, the pecan's doesn't.
    expect(splatHits('cream', target.x + 70, target.y, target)).toBe(true);
    expect(splatHits('pecan', target.x + 70, target.y, target)).toBe(false);
    expect(splatHits('pecan', target.x + TARGET_RADIUS, target.y, target)).toBe(true);
  });

  it('records the splat where the pie lands, with its type', () => {
    const state = holding('cream');
    fling(state, 100, 200);
    step(state, 2);
    expect(state.splats[0]).toMatchObject({ x: 100, y: 200, type: 'cream' });
  });

  it('never flings a pie backwards, even when aimed below the hand', () => {
    const state = holding('pecan');
    fling(state, HAND.x, HAND.y + 100);
    expect(state.flying[0].toY).toBeLessThan(HAND.y);
  });

  it('scores 20 for a hit, then builds a combo with each hit in a row', () => {
    const state = holding('pecan');
    expect(land(state, 'pecan', target.x, target.y)).toBe(HIT_POINTS);
    expect(land(state, 'pecan', target.x, target.y)).toBe(HIT_POINTS * 2);
    expect(land(state, 'cream', target.x, target.y)).toBe(HIT_POINTS * 3);
    expect(state.combo).toBe(3);
    expect(state.score).toBe(HIT_POINTS * 6);
  });

  it('resets the combo on a miss', () => {
    const state = holding('pecan');
    land(state, 'pecan', target.x, target.y);
    land(state, 'pecan', target.x, target.y);
    expect(land(state, 'pecan', 50, 400)).toBe(0);
    expect(state.combo).toBe(0);
    expect(land(state, 'pecan', target.x, target.y)).toBe(HIT_POINTS);
    expect(state.score).toBe(HIT_POINTS * 4);
  });

  it('scores a pie that lands on a target after flying', () => {
    const state = holding('pecan');
    state.targets[0].y = 150;
    fling(state, state.targets[0].x, 150);
    // Step a tiny amount so the target barely moves before the pie lands.
    for (let i = 0; i < 100 && state.flying.length > 0; i++) step(state, 0.01);
    expect(state.score).toBe(HIT_POINTS);
  });

  it('ends the round after the 12th pie lands', () => {
    const state = createState(() => 0);
    for (let thrown = 0; thrown < ROUND_PIES; thrown++) {
      expect(state.phase).toBe('playing');
      state.held = 'pecan';
      fling(state, 50, 300);
      step(state, 1);
    }
    expect(state.piesLeft).toBe(0);
    expect(state.phase).toBe('over');
  });

  it('keeps playing while the last pie is still in the air', () => {
    const state = holding('cream');
    state.piesLeft = 1;
    fling(state, HAND.x, 0);
    step(state, 0.1);
    expect(state.phase).toBe('playing');
    step(state, 2);
    expect(state.phase).toBe('over');
  });

  it('cannot pick up another pie once all 12 are thrown', () => {
    const state = createState();
    state.piesLeft = 0;
    const pie = state.conveyor[0];
    expect(pickUp(state, pie.x, CONVEYOR_Y)).toBe(false);
  });
});
