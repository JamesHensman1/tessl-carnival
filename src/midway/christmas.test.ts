import { describe, expect, it } from 'vitest';
import { theme } from '../carnival';
import {
  boothOrder,
  christmasPalette,
  createSnow,
  lightColor,
  SNOW_CAP,
  snowCount,
  twinkleOn,
  updateSnow,
} from './christmas';
import { palette, seasonColors, snowGround } from './palette';

/** A repeatable stand-in for Math.random. */
function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('seasonColors', () => {
  it('dresses the midway in red-and-white bunting and frosty paths at Christmas', () => {
    const colors = seasonColors('christmas');
    expect(colors.bunting).toEqual([theme.colors.stripeA, theme.colors.stripeB]);
    expect(colors.path).toBe(theme.colors.stripeB);
    expect(colors.frost).toBe(theme.colors.water);
    expect(colors.frostAlpha).toBeGreaterThan(0);
  });

  it('covers the ground in snow at Christmas', () => {
    expect(seasonColors('christmas').ground).toBe(snowGround);
    expect(snowGround.field).not.toBe(palette.grass);
  });

  it('keeps the grass green in every other season', () => {
    expect(seasonColors('none').ground).toBeUndefined();
  });

  it('leaves every other season as the midway is today', () => {
    for (const season of ['none', 'easter', 'halloween', 'lunar-new-year'] as const) {
      expect(seasonColors(season)).toBe(palette);
    }
  });

  it('builds the Christmas lights from theme colours', () => {
    const themeColors: readonly string[] = Object.values(theme.colors);
    for (const color of christmasPalette.lights) expect(themeColors).toContain(color);
  });
});

describe('twinkleOn', () => {
  it('turns each light on and off over time', () => {
    for (let i = 0; i < 6; i++) {
      const states = new Set(Array.from({ length: 200 }, (_, n) => twinkleOn(n * 0.05, i)));
      expect(states).toEqual(new Set([true, false]));
    }
  });

  it('keeps most of a string lit at any moment', () => {
    for (const t of [0, 0.7, 3.2, 10]) {
      const lit = Array.from({ length: 40 }, (_, i) => twinkleOn(t, i)).filter(Boolean).length;
      expect(lit).toBeGreaterThan(20);
    }
  });

  it('gives the same answer for the same light and time', () => {
    expect(twinkleOn(1.25, 7)).toBe(twinkleOn(1.25, 7));
  });

  it('cycles the light colours along a string', () => {
    const { lights } = christmasPalette;
    expect(lightColor(0)).toBe(lights[0]);
    expect(lightColor(1)).toBe(lights[1]);
    expect(lightColor(lights.length)).toBe(lights[0]);
  });
});

describe('snowCount', () => {
  it('grows with the view', () => {
    expect(snowCount(400, 300)).toBeLessThan(snowCount(800, 600));
    expect(snowCount(0, 600)).toBe(0);
  });

  it('never passes the cap, however big the screen', () => {
    expect(snowCount(7680, 4320)).toBe(SNOW_CAP);
    expect(SNOW_CAP).toBeLessThanOrEqual(400);
  });
});

describe('createSnow', () => {
  it('makes the flakes asked for, inside the view', () => {
    const flakes = createSnow(50, seeded());
    expect(flakes).toHaveLength(50);
    for (const flake of flakes) {
      expect(flake.x).toBeGreaterThanOrEqual(0);
      expect(flake.x).toBeLessThan(1);
      expect(flake.y).toBeGreaterThanOrEqual(0);
      expect(flake.y).toBeLessThan(1);
    }
  });

  it('holds to the cap', () => {
    expect(createSnow(SNOW_CAP * 10, seeded())).toHaveLength(SNOW_CAP);
  });
});

describe('updateSnow', () => {
  it('lets the snow fall', () => {
    const [flake] = createSnow(1, () => 0.25);
    const before = flake.y;
    updateSnow([flake], 0.5, 0);
    expect(flake.y).toBeCloseTo(before + flake.speed * 0.5);
  });

  it('sways the flakes side to side', () => {
    const [flake] = createSnow(1, () => 0.25);
    const before = flake.x;
    updateSnow([flake], 0.5, 0);
    expect(flake.x).not.toBe(before);
    expect(Math.abs(flake.x - before)).toBeLessThan(0.01);
  });

  it('brings a flake that falls off the bottom back in at the top', () => {
    const [flake] = createSnow(1, () => 0.5);
    flake.y = 0.99;
    updateSnow([flake], 1, 0);
    expect(flake.y).toBeGreaterThanOrEqual(0);
    expect(flake.y).toBeLessThan(0.2);
  });

  it('keeps every flake in the view over a long snowfall', () => {
    const flakes = createSnow(40, seeded(7));
    for (let n = 0; n < 2000; n++) updateSnow(flakes, 0.05, n * 0.05);
    for (const flake of flakes) {
      expect(flake.x).toBeGreaterThanOrEqual(0);
      expect(flake.x).toBeLessThan(1);
      expect(flake.y).toBeGreaterThanOrEqual(0);
      expect(flake.y).toBeLessThan(1);
    }
  });
});

describe('boothOrder', () => {
  const games = [{ id: 'water-cannon' }, { id: 'coconut-shy' }, { id: 'snowball-sledge' }];

  it('puts Snowball Sledge first at Christmas', () => {
    expect(boothOrder(games, 'christmas').map((g) => g.id)).toEqual([
      'snowball-sledge',
      'water-cannon',
      'coconut-shy',
    ]);
  });

  it('keeps the usual order in any other season', () => {
    expect(boothOrder(games, 'none')).toEqual(games);
    expect(boothOrder(games, 'halloween')).toEqual(games);
  });

  it('keeps the usual order when there is no Snowball Sledge', () => {
    const others = games.slice(0, 2);
    expect(boothOrder(others, 'christmas')).toEqual(others);
  });
});
