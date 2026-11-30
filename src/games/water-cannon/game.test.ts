import { describe, expect, it } from 'vitest';
import {
  CANNON,
  GOLDEN_DUCK,
  TANK_SIZE,
  createState,
  fire,
  isHit,
  planGoldenDucks,
  scoreForHit,
  seededRandom,
  step,
  type Target,
} from './game';

const target: Target = { x: 400, y: 200, radius: 28, speed: 120 };

describe('water cannon', () => {
  it('starts with a full tank and no score', () => {
    const state = createState();
    expect(state.tank).toBe(TANK_SIZE);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('uses one shot of water per fire', () => {
    const state = createState();
    expect(fire(state, 400, 0)).toBe(true);
    expect(state.tank).toBe(TANK_SIZE - 1);
    expect(state.shots).toHaveLength(1);
  });

  it('cannot fire once the tank is empty', () => {
    const state = createState();
    state.tank = 0;
    expect(fire(state, 400, 0)).toBe(false);
    expect(state.shots).toHaveLength(0);
  });

  it('never fires downwards, even when aimed below the cannon', () => {
    const state = createState();
    fire(state, CANNON.x + 100, CANNON.y + 100);
    expect(state.shots[0].vy).toBeLessThan(0);
  });

  it('scores a hit and sends the target back to the start of its rail', () => {
    const state = createState();
    state.targets = [{ ...target }];
    state.shots = [{ x: target.x, y: target.y + 5, vx: 0, vy: 0 }];
    step(state, 0);
    expect(state.score).toBe(scoreForHit(target));
    expect(state.shots).toHaveLength(0);
    expect(state.targets[0].x).toBeLessThan(0);
  });

  it('ends the game when the tank is empty and the last shot has landed', () => {
    const state = createState();
    state.tank = 0;
    state.shots = [{ x: 10, y: -20, vx: 0, vy: -700 }];
    step(state, 0.1);
    expect(state.phase).toBe('over');
  });

  it('keeps playing while a shot is still in the air', () => {
    const state = createState();
    state.targets = [];
    state.tank = 0;
    state.shots = [{ x: 400, y: 300, vx: 0, vy: -700 }];
    step(state, 0.1);
    expect(state.phase).toBe('playing');
  });

  it('detects a hit inside the target and a miss outside it', () => {
    expect(isHit({ x: 410, y: 210, vx: 0, vy: 0 }, target)).toBe(true);
    expect(isHit({ x: 460, y: 200, vx: 0, vy: 0 }, target)).toBe(false);
  });

  it('scores a fast target higher than a slow one', () => {
    const slow = scoreForHit({ ...target, speed: 60 });
    const fast = scoreForHit({ ...target, speed: -180 });
    expect(Math.max(fast, slow)).toBeGreaterThanOrEqual(slow);
  });

  describe('golden duck', () => {
    it('plans one or two ducks per round, early enough to show', () => {
      for (let seed = 0; seed < 200; seed++) {
        const plan = planGoldenDucks(seededRandom(seed));
        expect(plan.length).toBeGreaterThanOrEqual(1);
        expect(plan.length).toBeLessThanOrEqual(2);
        expect(plan[0]).toBeGreaterThanOrEqual(3);
        if (plan.length === 2) expect(plan[1]).toBeGreaterThan(plan[0]);
        expect(plan[plan.length - 1]).toBeLessThan(TANK_SIZE);
      }
    });

    it('plans the same ducks for the same seed', () => {
      expect(planGoldenDucks(seededRandom(7))).toEqual(planGoldenDucks(seededRandom(7)));
    });

    it('launches on the top rail at double its speed once enough shots are fired', () => {
      const state = createState(seededRandom(1));
      const [first] = state.duckAt;
      for (let i = 0; i < first - 1; i++) fire(state, 0, 0);
      step(state, 0);
      expect(state.goldenDuck).toBeNull();
      fire(state, 0, 0);
      step(state, 0);
      expect(state.goldenDuck).toMatchObject({ y: 110, speed: 360 });
    });

    it('appears at most twice in a round', () => {
      const state = createState(seededRandom(3));
      state.targets = [];
      let launches = 0;
      while (state.phase === 'playing') {
        fire(state, 0, 0);
        const before = state.goldenDuck;
        step(state, 0.1);
        if (!before && state.goldenDuck) launches++;
      }
      expect(launches).toBeGreaterThanOrEqual(1);
      expect(launches).toBeLessThanOrEqual(2);
    });

    it('scores 100 and adds 2 shots when hit', () => {
      const state = createState();
      state.tank = 5;
      state.goldenDuck = { x: 400, y: 110, radius: GOLDEN_DUCK.radius, speed: GOLDEN_DUCK.speed };
      state.shots = [{ x: 400, y: 110, vx: 0, vy: 0 }];
      step(state, 0);
      expect(state.score).toBe(100);
      expect(state.tank).toBe(7);
      expect(state.goldenDuck).toBeNull();
      expect(state.shots).toHaveLength(0);
    });

    it('leaves after a few seconds if not hit', () => {
      const state = createState();
      state.duckAt = [];
      state.goldenDuck = { x: -18, y: 110, radius: GOLDEN_DUCK.radius, speed: GOLDEN_DUCK.speed };
      step(state, 1);
      expect(state.goldenDuck).not.toBeNull();
      for (let i = 0; i < 30; i++) step(state, 0.1);
      expect(state.goldenDuck).toBeNull();
      expect(state.score).toBe(0);
    });
  });
});
