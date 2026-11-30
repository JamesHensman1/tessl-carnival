import { describe, expect, it } from 'vitest';
import {
  FLAME_Y,
  LANTERNS_PER_ROUND,
  POINTS,
  WINDOWS,
  createState,
  gradeFor,
  light,
  pointsFor,
  step,
  zodiacAnimal,
  type LanternLiftState,
} from './game';

/** Puts a lantern `offset` pixels below the flame line, ready to light. */
function lanternAt(state: LanternLiftState, offset: number, zodiac = false) {
  state.current = { y: FLAME_Y + offset, speed: 120, zodiac };
  state.launched += 1;
}

describe('lantern lift', () => {
  it('starts with no lanterns launched and no score', () => {
    const state = createState({ year: 2026, zodiacIndex: 3 });
    expect(state.launched).toBe(0);
    expect(state.score).toBe(0);
    expect(state.streak).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('grades a light by how close the lantern is to the flame line', () => {
    expect(gradeFor(0)).toBe('perfect');
    expect(gradeFor(-WINDOWS.perfect)).toBe('perfect');
    expect(gradeFor(WINDOWS.perfect + 1)).toBe('good');
    expect(gradeFor(-WINDOWS.good)).toBe('good');
    expect(gradeFor(WINDOWS.good + 1)).toBe('ok');
    expect(gradeFor(WINDOWS.ok)).toBe('ok');
    expect(gradeFor(WINDOWS.ok + 1)).toBe('miss');
  });

  it('scores 10, 25 and 50 for ok, good and perfect lights', () => {
    for (const [offset, points] of [
      [WINDOWS.ok, 10],
      [WINDOWS.good, 25],
      [0, 50],
    ] as const) {
      const state = createState({ year: 2026, zodiacIndex: 11 });
      lanternAt(state, offset);
      light(state);
      expect(state.score).toBe(points);
    }
  });

  it('scores nothing for a click far from the flame line', () => {
    const state = createState({ year: 2026, zodiacIndex: 11 });
    lanternAt(state, 200);
    expect(light(state)).toBe('miss');
    expect(state.score).toBe(0);
    expect(state.current).toBeNull();
  });

  it('multiplies consecutive perfects: ×2, then ×3', () => {
    const state = createState({ year: 2026, zodiacIndex: 11 });
    const scores: number[] = [];
    for (let i = 0; i < 3; i++) {
      lanternAt(state, 0);
      light(state);
      scores.push(state.score);
    }
    expect(scores).toEqual([50, 150, 300]);
    expect(state.streak).toBe(3);
  });

  it('resets the multiplier after a light that is not perfect', () => {
    const state = createState({ year: 2026, zodiacIndex: 11 });
    lanternAt(state, 0);
    light(state);
    lanternAt(state, WINDOWS.good);
    light(state);
    expect(state.streak).toBe(0);
    lanternAt(state, 0);
    light(state);
    expect(state.score).toBe(50 + 25 + 50);
  });

  it('resets the multiplier when a lantern drifts past unlit', () => {
    const state = createState({ year: 2026, zodiacIndex: 11 });
    lanternAt(state, 0);
    light(state);
    lanternAt(state, -WINDOWS.ok + 1);
    step(state, 0.1);
    expect(state.current).toBeNull();
    expect(state.last?.grade).toBe('miss');
    expect(state.streak).toBe(0);
  });

  it('sets off fireworks on a perfect light only', () => {
    const state = createState({ year: 2026, zodiacIndex: 11 });
    lanternAt(state, WINDOWS.good);
    light(state);
    expect(state.fireworks).toHaveLength(0);
    lanternAt(state, 0);
    light(state);
    expect(state.fireworks.length).toBeGreaterThan(0);
  });

  it('picks the zodiac animal from the year', () => {
    expect(zodiacAnimal(2024)).toBe('Dragon');
    expect(zodiacAnimal(2025)).toBe('Snake');
    expect(zodiacAnimal(2026)).toBe('Horse');
    expect(zodiacAnimal(2027)).toBe('Goat');
    expect(zodiacAnimal(2032)).toBe('Rat');
    expect(zodiacAnimal(2019)).toBe('Pig');
    expect(createState({ year: 2026 }).animal).toBe('Horse');
  });

  it('doubles the score of the zodiac lantern, multiplier included', () => {
    expect(pointsFor('good', 0, true)).toBe(POINTS.good * 2);
    expect(pointsFor('perfect', 2, true)).toBe(POINTS.perfect * 2 * 2);
    const state = createState({ year: 2026, zodiacIndex: 0 });
    lanternAt(state, WINDOWS.ok, true);
    light(state);
    expect(state.score).toBe(20);
  });

  it('makes exactly one lantern a round the zodiac lantern', () => {
    const state = createState({ year: 2026, zodiacIndex: 4 });
    const zodiac: boolean[] = [];
    while (state.phase === 'playing') {
      step(state, 0.05);
      if (state.current && state.current.y > FLAME_Y + WINDOWS.ok) {
        if (zodiac.length < state.launched) zodiac.push(state.current.zodiac);
      }
    }
    expect(zodiac).toHaveLength(LANTERNS_PER_ROUND);
    expect(zodiac.filter(Boolean)).toHaveLength(1);
    expect(zodiac[4]).toBe(true);
  });

  it('ends the round after 12 lanterns', () => {
    const state = createState({ year: 2026, zodiacIndex: 0 });
    let steps = 0;
    while (state.phase === 'playing' && steps < 10_000) {
      step(state, 0.05);
      steps += 1;
    }
    expect(state.phase).toBe('over');
    expect(state.launched).toBe(LANTERNS_PER_ROUND);
  });

  it('keeps playing while the last lantern is still in the sky', () => {
    const state = createState({ year: 2026, zodiacIndex: 0 });
    state.launched = LANTERNS_PER_ROUND - 1;
    lanternAt(state, 0);
    light(state);
    step(state, 0.05);
    expect(state.phase).toBe('playing');
  });

  it('ignores clicks once the round is over', () => {
    const state = createState({ year: 2026, zodiacIndex: 0 });
    state.phase = 'over';
    lanternAt(state, 0);
    expect(light(state)).toBeNull();
    expect(state.score).toBe(0);
  });
});
