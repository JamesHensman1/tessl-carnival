import { describe, expect, it } from 'vitest';
import { passport, passportText } from './passport';

const scores = (played: Record<string, number>) => (gameId: string) => played[gameId];

describe('passport', () => {
  it('stamps the games that have a score and no others', () => {
    const result = passport(['water-cannon', 'ring-toss', 'duck-pond'], scores({ 'ring-toss': 0 }));
    expect([...result.stamped]).toEqual(['ring-toss']);
    expect(result.played).toBe(1);
    expect(result.total).toBe(3);
    expect(result.complete).toBe(false);
  });

  it("doesn't count coming soon booths", () => {
    const result = passport(['water-cannon', undefined, undefined], scores({ 'water-cannon': 12 }));
    expect(result.total).toBe(1);
    expect(result.played).toBe(1);
    expect(result.complete).toBe(true);
  });

  it('is complete only once every game has a score', () => {
    const ids = ['water-cannon', 'ring-toss'];
    expect(passport(ids, scores({ 'water-cannon': 3 })).complete).toBe(false);
    expect(passport(ids, scores({ 'water-cannon': 3, 'ring-toss': 5 })).complete).toBe(true);
  });

  it('is not complete with no games at all', () => {
    expect(passport([undefined], scores({})).complete).toBe(false);
  });
});

describe('passportText', () => {
  it('shows progress until the passport is complete', () => {
    const ids = ['water-cannon', 'ring-toss', 'duck-pond', 'darts', 'coconut-shy'];
    expect(passportText(passport(ids, scores({ darts: 1, 'duck-pond': 4 })))).toBe(
      'Passport: 2 of 5 booths',
    );
    expect(passportText(passport(['darts'], scores({ darts: 1 })))).toBe('Passport complete!');
  });
});
