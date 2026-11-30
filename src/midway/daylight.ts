import { palette } from './palette';

/**
 * The midway's time of day: the sky's colours, how much the scene darkens and
 * how bright the lights are. Plain functions, so they test without a browser.
 */

export type TimeOfDay = keyof typeof palette.times;

/** Seconds for one full day, sunset, night and dawn. */
export const DAY_LENGTH = 180;

/** Where in the cycle (0 to 1) each time of day sits at its fullest. */
export const TIME_PHASES: Record<TimeOfDay, number> = { day: 0.15, sunset: 0.45, night: 0.7 };

/** The cycle as keyframes: long day and night, with a sunset and a dawn between. */
const KEYFRAMES: readonly { at: number; time: TimeOfDay }[] = [
  { at: 0, time: 'day' },
  { at: 0.32, time: 'day' },
  { at: 0.45, time: 'sunset' },
  { at: 0.58, time: 'night' },
  { at: 0.86, time: 'night' },
  { at: 0.93, time: 'sunset' },
  { at: 1, time: 'day' },
];

export interface Daylight {
  skyHigh: string;
  sky: string;
  cloud: string;
  cloudShade: string;
  /** Laid over the whole scene at `shadeAlpha` to darken it. */
  shade: string;
  shadeAlpha: number;
  /** How bright the lights are, from 0 (off) to 1 (full night). */
  lights: number;
}

/** Where in the cycle (0 to 1) the midway is, `seconds` after it opened. */
export function cyclePhase(seconds: number, length = DAY_LENGTH): number {
  const phase = (seconds / length) % 1;
  return phase < 0 ? phase + 1 : phase;
}

/** The time of day a `?time=` query asks to freeze at, if it names one. */
export function frozenTime(search: string): TimeOfDay | undefined {
  const time = new URLSearchParams(search).get('time');
  return time !== null && Object.hasOwn(TIME_PHASES, time) ? (time as TimeOfDay) : undefined;
}

/** Mixes two `#rrggbb` colours, `s` of the way from `a` to `b`. */
export function mixColor(a: string, b: string, s: number): string {
  const from = parseInt(a.slice(1), 16);
  const to = parseInt(b.slice(1), 16);
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const x = (from >> shift) & 255;
    const y = (to >> shift) & 255;
    out |= Math.round(x + (y - x) * s) << shift;
  }
  return `#${out.toString(16).padStart(6, '0')}`;
}

/** The sky, shade and lights at a point in the cycle. */
export function daylight(phase: number): Daylight {
  const p = cyclePhase(phase, 1);
  const next = KEYFRAMES.findIndex((k) => k.at > p);
  const a = KEYFRAMES[next - 1];
  const b = KEYFRAMES[next];
  // Ease in and out of each keyframe so the changes never snap.
  const linear = (p - a.at) / (b.at - a.at);
  const s = linear * linear * (3 - 2 * linear);
  const from = palette.times[a.time];
  const to = palette.times[b.time];
  return {
    skyHigh: mixColor(from.skyHigh, to.skyHigh, s),
    sky: mixColor(from.sky, to.sky, s),
    cloud: mixColor(from.cloud, to.cloud, s),
    cloudShade: mixColor(from.cloudShade, to.cloudShade, s),
    shade: mixColor(from.shade, to.shade, s),
    shadeAlpha: from.shadeAlpha + (to.shadeAlpha - from.shadeAlpha) * s,
    lights: from.lights + (to.lights - from.lights) * s,
  };
}
