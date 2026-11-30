export const seasons = [
  'easter',
  'halloween',
  'thanksgiving',
  'christmas',
  'lunar-new-year',
  'none',
] as const;
export type Season = (typeof seasons)[number];

export const weathers = ['sunny', 'rain', 'wind', 'snow', 'fog', 'storm'] as const;
export type Weather = (typeof weathers)[number];

export interface Conditions {
  season: Season;
  weather: Weather;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Lunar New Year's day for each year the carnival knows, as [month (1-12), day]. */
const lunarNewYear: Readonly<Record<number, readonly [number, number]>> = {
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
};

/** Days since the epoch for a calendar date, so date maths ignores clocks and time zones. */
function dayNumber(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

/** The local calendar day of a date, as a day number. */
function localDay(date: Date): number {
  return dayNumber(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** Easter Sunday for a year, by the anonymous Gregorian algorithm, as [month (1-12), day]. */
export function easterSunday(year: number): [number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

/** US Thanksgiving for a year: the 4th Thursday of November, as the day of the month. */
export function thanksgivingDay(year: number): number {
  const firstWeekday = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const firstThursday = 1 + ((4 - firstWeekday + 7) % 7);
  return firstThursday + 21;
}

function within(today: number, first: number, last: number): boolean {
  return today >= first && today <= last;
}

/** Which carnival season a date falls in, by its local calendar day. */
export function seasonFor(date: Date): Season {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const today = localDay(date);

  const [easterMonth, easterDay] = easterSunday(year);
  const easter = dayNumber(year, easterMonth, easterDay);
  if (within(today, easter - 6, easter)) return 'easter';

  if (month === 10 && day >= 15) return 'halloween';

  // Checked before Christmas: when Thanksgiving is 28 November, its week runs into 1 December.
  const thanksgiving = dayNumber(year, 11, thanksgivingDay(year));
  if (within(today, thanksgiving - 3, thanksgiving + 3)) return 'thanksgiving';

  if (month === 12 && day <= 26) return 'christmas';

  const newYear = lunarNewYear[year];
  if (newYear) {
    const first = dayNumber(year, newYear[0], newYear[1]);
    if (within(today, first, first + 14)) return 'lunar-new-year';
  }

  return 'none';
}

/** How likely each weather is, out of the total. Snow only counts from December to February. */
const weatherWeights: readonly (readonly [Weather, number])[] = [
  ['sunny', 60],
  ['rain', 12],
  ['wind', 10],
  ['fog', 8],
  ['storm', 4],
  ['snow', 6],
];

/** A number in [0, 1) that depends only on the seed. */
function seededRandom(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The weather on a date. The same calendar day always has the same weather. */
export function weatherFor(date: Date): Weather {
  const month = date.getMonth() + 1;
  const winter = month === 12 || month <= 2;
  const total = weatherWeights.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = seededRandom(localDay(date)) * total;
  for (const [weather, weight] of weatherWeights) {
    if (roll < weight) return weather === 'snow' && !winter ? 'sunny' : weather;
    roll -= weight;
  }
  return 'sunny';
}

function isSeason(value: string | null): value is Season {
  return (seasons as readonly (string | null)[]).includes(value);
}

function isWeather(value: string | null): value is Weather {
  return (weathers as readonly (string | null)[]).includes(value);
}

/**
 * The season the carnival shows when no holiday falls on the date. Other
 * holidays still take over on their own dates; `?season=none` turns it off.
 */
export const DEFAULT_SEASON: Season = 'christmas';

/** The season for a date, falling back to the default when no holiday is on. */
export function seasonOrDefault(date: Date): Season {
  const season = seasonFor(date);
  return season === 'none' ? DEFAULT_SEASON : season;
}

/**
 * The query string that flips Christmas on or off from the current season,
 * keeping every other parameter. Used by the season button on the midway.
 */
export function toggledSeasonSearch(search: string, current: Season): string {
  const params = new URLSearchParams(search);
  params.set('season', current === 'christmas' ? 'none' : 'christmas');
  return `?${params.toString()}`;
}

/**
 * The season and weather for a date. `search` is a query string such as
 * `location.search`: a valid `?season=` or `?weather=` overrides the date's.
 * With no override, a date outside every holiday shows the default season.
 */
export function currentConditions(date: Date, search: string): Conditions {
  const params = new URLSearchParams(search);
  const season = params.get('season');
  const weather = params.get('weather');
  return {
    season: isSeason(season) ? season : seasonOrDefault(date),
    weather: isWeather(weather) ? weather : weatherFor(date),
  };
}
