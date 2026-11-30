import { describe, expect, it } from 'vitest';
import { cyclePhase, DAY_LENGTH, daylight, frozenTime, mixColor, TIME_PHASES } from './daylight';
import { palette } from './palette';

describe('cyclePhase', () => {
  it('runs from 0 to 1 over a day and loops', () => {
    expect(cyclePhase(0)).toBe(0);
    expect(cyclePhase(DAY_LENGTH / 2)).toBeCloseTo(0.5);
    expect(cyclePhase(DAY_LENGTH * 3 + DAY_LENGTH / 4)).toBeCloseTo(0.25);
  });

  it('takes about three minutes for a full cycle', () => {
    expect(DAY_LENGTH).toBe(180);
  });
});

describe('frozenTime', () => {
  it('reads day, sunset or night from the query', () => {
    expect(frozenTime('?time=night')).toBe('night');
    expect(frozenTime('?time=sunset')).toBe('sunset');
    expect(frozenTime('?x=1&time=day')).toBe('day');
  });

  it('ignores a missing or unknown time', () => {
    expect(frozenTime('')).toBeUndefined();
    expect(frozenTime('?time=noon')).toBeUndefined();
    expect(frozenTime('?time=toString')).toBeUndefined();
  });
});

describe('mixColor', () => {
  it('blends each channel', () => {
    expect(mixColor('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixColor('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixColor('#000000', '#ff8040', 0.5)).toBe('#804020');
  });
});

describe('daylight', () => {
  it('shows each time of day at its own phase', () => {
    for (const time of ['day', 'sunset', 'night'] as const) {
      const light = daylight(TIME_PHASES[time]);
      expect(light.sky).toBe(palette.times[time].sky);
      expect(light.skyHigh).toBe(palette.times[time].skyHigh);
    }
  });

  it('moves through day, sunset and night, then back to day', () => {
    const darkness = [0, 0.2, 0.45, 0.7, 0.9, 0.99].map((p) => daylight(p).shadeAlpha);
    expect(darkness[0]).toBe(0);
    expect(darkness[2]).toBeGreaterThan(darkness[1]);
    expect(darkness[3]).toBeGreaterThan(darkness[2]);
    expect(darkness[4]).toBeLessThan(darkness[3]);
    expect(darkness[5]).toBeLessThan(0.01);
    expect(daylight(1)).toEqual(daylight(0));
  });

  it('turns the lights off by day and full on at night', () => {
    expect(daylight(TIME_PHASES.day).lights).toBe(0);
    expect(daylight(TIME_PHASES.night).lights).toBe(1);
    expect(daylight(TIME_PHASES.sunset).lights).toBeGreaterThan(0);
  });

  it('changes smoothly, with no jumps', () => {
    let last = daylight(0);
    for (let i = 1; i <= 1000; i++) {
      const next = daylight(i / 1000);
      expect(Math.abs(next.lights - last.lights)).toBeLessThan(0.05);
      expect(Math.abs(next.shadeAlpha - last.shadeAlpha)).toBeLessThan(0.05);
      last = next;
    }
  });
});
