import { describe, expect, it } from 'vitest';
import {
  BALLS_PER_ROUND,
  CLEAR_BONUS,
  GRAVITY,
  KNOCK_OFF_SPEED,
  LAUNCH,
  MAX_DRAG,
  POWER,
  createState,
  isKnockOff,
  positionAt,
  step,
  throwBall,
  throwVelocity,
  type Coconut,
  type CoconutShyState,
} from './game';

/** Puts a ball just short of a coconut, flying straight at it at `speed`. */
function ballAt(state: CoconutShyState, coconut: Coconut, speed: number) {
  state.ball = { x: coconut.x - 40, y: coconut.y, vx: speed, vy: 0 };
}

describe('coconut shy', () => {
  it('starts with six balls, no score and a coconut at each of three distances', () => {
    const state = createState();
    expect(state.ballsLeft).toBe(BALLS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.coconuts.map((c) => c.points)).toEqual([10, 20, 30]);
    const xs = state.coconuts.map((c) => c.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
  });

  describe('a throw', () => {
    it('flies away from the drag, like a slingshot', () => {
      const velocity = throwVelocity({ x: -30, y: 40 });
      expect(velocity.x).toBeGreaterThan(0);
      expect(velocity.y).toBeLessThan(0);
    });

    it('is faster the further the ball is dragged, up to the limit', () => {
      const speed = (pull: number) => Math.hypot(throwVelocity({ x: -pull, y: 0 }).x, 0);
      expect(speed(40)).toBe(40 * POWER);
      expect(speed(80)).toBeGreaterThan(speed(40));
      expect(speed(MAX_DRAG * 2)).toBe(MAX_DRAG * POWER);
    });

    it('rises and falls back under gravity', () => {
      const velocity = { x: 300, y: -450 };
      const peakTime = -velocity.y / GRAVITY;
      const peak = positionAt(LAUNCH, velocity, peakTime);
      expect(peak.y).toBeLessThan(LAUNCH.y);
      expect(positionAt(LAUNCH, velocity, peakTime * 2).y).toBeCloseTo(LAUNCH.y);
      expect(positionAt(LAUNCH, velocity, 1).x).toBeCloseTo(LAUNCH.x + 300);
    });

    it('follows the same path in the game as positionAt predicts', () => {
      const state = createState();
      for (const coconut of state.coconuts) coconut.y = -1000;
      throwBall(state, { x: -60, y: 60 });
      const velocity = throwVelocity({ x: -60, y: 60 });
      for (let i = 0; i < 30; i++) step(state, 1 / 60);
      const expected = positionAt(LAUNCH, velocity, 0.5);
      expect(state.ball?.x).toBeCloseTo(expected.x, 5);
      expect(state.ball?.y).toBeCloseTo(expected.y, 5);
    });

    it('uses one ball, and only one ball can be in the air', () => {
      const state = createState();
      expect(throwBall(state, { x: -60, y: 60 })).toBe(true);
      expect(state.ballsLeft).toBe(BALLS_PER_ROUND - 1);
      expect(throwBall(state, { x: -60, y: 60 })).toBe(false);
      expect(state.ballsLeft).toBe(BALLS_PER_ROUND - 1);
    });

    it('ignores a tap with no drag', () => {
      const state = createState();
      expect(throwBall(state, { x: 1, y: 1 })).toBe(false);
      expect(state.ballsLeft).toBe(BALLS_PER_ROUND);
    });

    it('is gone once it lands', () => {
      const state = createState();
      state.ball = { x: 200, y: 430, vx: 0, vy: 300 };
      step(state, 0.1);
      expect(state.ball).toBeNull();
    });
  });

  describe('a hit', () => {
    it('wobbles the coconut when it is too soft', () => {
      const state = createState();
      const near = state.coconuts[0];
      ballAt(state, near, KNOCK_OFF_SPEED - 100);
      step(state, 0.1);
      expect(state.ball).toBeNull();
      expect(near.knockedOff).toBe(false);
      expect(near.wobble).toBeGreaterThan(0);
      expect(state.score).toBe(0);
    });

    it('knocks the coconut off when it is hard enough, and scores by distance', () => {
      const state = createState();
      const far = state.coconuts[2];
      ballAt(state, far, KNOCK_OFF_SPEED + 100);
      step(state, 0.1);
      expect(far.knockedOff).toBe(true);
      expect(state.score).toBe(30);
    });

    it('draws the line at the knock-off speed', () => {
      expect(isKnockOff({ x: 0, y: 0, vx: KNOCK_OFF_SPEED, vy: 0 })).toBe(true);
      expect(isKnockOff({ x: 0, y: 0, vx: KNOCK_OFF_SPEED - 1, vy: 0 })).toBe(false);
    });

    it('settles the wobble over time', () => {
      const state = createState();
      ballAt(state, state.coconuts[0], KNOCK_OFF_SPEED - 100);
      step(state, 0.1);
      for (let i = 0; i < 120; i++) step(state, 1 / 60);
      expect(state.coconuts[0].wobble).toBe(0);
    });

    it('passes a knocked-off coconut by', () => {
      const state = createState();
      const near = state.coconuts[0];
      near.knockedOff = true;
      ballAt(state, near, KNOCK_OFF_SPEED + 100);
      step(state, 0.1);
      expect(state.score).toBe(0);
    });
  });

  describe('the round', () => {
    it('adds the bonus and ends when every coconut is knocked off', () => {
      const state = createState();
      state.coconuts[0].knockedOff = true;
      state.coconuts[1].knockedOff = true;
      state.score = 30;
      state.ballsLeft = 3;
      ballAt(state, state.coconuts[2], KNOCK_OFF_SPEED + 100);
      step(state, 0.1);
      expect(state.phase).toBe('over');
      expect(state.score).toBe(30 + 30 + CLEAR_BONUS);
    });

    it('still gives the bonus when the last ball clears the posts', () => {
      const state = createState();
      state.coconuts[0].knockedOff = true;
      state.coconuts[1].knockedOff = true;
      state.ballsLeft = 0;
      ballAt(state, state.coconuts[2], KNOCK_OFF_SPEED + 100);
      step(state, 0.1);
      expect(state.score).toBe(30 + CLEAR_BONUS);
    });

    it('ends with no bonus when the balls run out and a coconut is still up', () => {
      const state = createState();
      state.ballsLeft = 0;
      ballAt(state, state.coconuts[0], KNOCK_OFF_SPEED + 100);
      step(state, 0.1);
      expect(state.phase).toBe('over');
      expect(state.score).toBe(10);
    });

    it('keeps playing while the last ball is still in the air', () => {
      const state = createState();
      state.coconuts = state.coconuts.slice(0, 1);
      state.ballsLeft = 0;
      state.ball = { x: 150, y: 100, vx: 0, vy: -200 };
      step(state, 0.05);
      expect(state.phase).toBe('playing');
    });

    it('cannot throw once the round is over', () => {
      const state = createState();
      state.phase = 'over';
      expect(throwBall(state, { x: -60, y: 60 })).toBe(false);
    });

    it('cannot throw with no balls left', () => {
      const state = createState();
      state.ballsLeft = 0;
      expect(throwBall(state, { x: -60, y: 60 })).toBe(false);
    });
  });
});
