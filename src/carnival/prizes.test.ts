import { describe, expect, it } from 'vitest';
import { prizeFor, prizeText } from './prizes';

const tiers = [
  { name: 'Gold', minScore: 500 },
  { name: 'Bronze', minScore: 100 },
  { name: 'Silver', minScore: 250 },
];

describe('prizeFor', () => {
  it('gives nothing below the lowest tier', () => {
    expect(prizeFor(99, tiers)).toBeUndefined();
  });

  it('gives the best tier the score reaches, whatever order tiers are listed in', () => {
    expect(prizeFor(100, tiers)?.name).toBe('Bronze');
    expect(prizeFor(499, tiers)?.name).toBe('Silver');
    expect(prizeFor(10_000, tiers)?.name).toBe('Gold');
  });
});

describe('prizeText', () => {
  it('aims for the lowest prize when there is no score yet', () => {
    expect(prizeText(undefined, tiers)).toBe('Score 100 for a Bronze');
  });

  it('aims for the lowest prize when the best score has won nothing', () => {
    expect(prizeText(40, tiers)).toBe('Score 100 for a Bronze');
  });

  it('names the prize won and the next one to aim for at a mid score', () => {
    expect(prizeText(300, tiers)).toBe('Prize: Silver. Score 500 for a Gold');
  });

  it('names only the prize won once the top prize is reached', () => {
    expect(prizeText(500, tiers)).toBe('Prize: Gold');
  });

  it('says nothing for a game without prizes', () => {
    expect(prizeText(300, [])).toBe('');
  });
});
