import { describe, expect, it } from 'vitest';
import {
  currentConditions,
  DEFAULT_SEASON,
  toggledSeasonSearch,
  easterSunday,
  seasonFor,
  thanksgivingDay,
  weatherFor,
  type Weather,
} from './season';

/** Midday on a local calendar day; month is 1-12. */
function day(year: number, month: number, date: number): Date {
  return new Date(year, month - 1, date, 12);
}

function everyDay(year: number, month: number): Date[] {
  const days = new Date(year, month, 0).getDate();
  return Array.from({ length: days }, (_, i) => day(year, month, i + 1));
}

describe('easterSunday', () => {
  it('matches known Easter dates', () => {
    expect(easterSunday(2026)).toEqual([4, 5]);
    expect(easterSunday(2027)).toEqual([3, 28]);
    expect(easterSunday(2038)).toEqual([4, 25]);
  });
});

describe('thanksgivingDay', () => {
  it('is the 4th Thursday of November', () => {
    expect(thanksgivingDay(2026)).toBe(26);
    expect(thanksgivingDay(2030)).toBe(28);
  });
});

describe('seasonFor', () => {
  it('is easter for the 7 days up to and including Easter Sunday', () => {
    // Easter 2026 is 5 April.
    expect(seasonFor(day(2026, 3, 29))).toBe('none');
    expect(seasonFor(day(2026, 3, 30))).toBe('easter');
    expect(seasonFor(day(2026, 4, 5))).toBe('easter');
    expect(seasonFor(day(2026, 4, 6))).toBe('none');
    // Easter 2027 is 28 March.
    expect(seasonFor(day(2027, 3, 21))).toBe('none');
    expect(seasonFor(day(2027, 3, 22))).toBe('easter');
    expect(seasonFor(day(2027, 3, 28))).toBe('easter');
    expect(seasonFor(day(2027, 3, 29))).toBe('none');
  });

  it('is halloween from 15 to 31 October', () => {
    expect(seasonFor(day(2026, 10, 14))).toBe('none');
    expect(seasonFor(day(2026, 10, 15))).toBe('halloween');
    expect(seasonFor(day(2026, 10, 31))).toBe('halloween');
    expect(seasonFor(day(2026, 11, 1))).toBe('none');
  });

  it('is thanksgiving from the Monday to the Sunday of Thanksgiving week', () => {
    // Thanksgiving 2026 is Thursday 26 November.
    expect(seasonFor(day(2026, 11, 22))).toBe('none');
    expect(seasonFor(day(2026, 11, 23))).toBe('thanksgiving');
    expect(seasonFor(day(2026, 11, 29))).toBe('thanksgiving');
    expect(seasonFor(day(2026, 11, 30))).toBe('none');
  });

  it('keeps thanksgiving week whole when it runs into December', () => {
    // Thanksgiving 2030 is Thursday 28 November, so its week ends on Sunday 1 December.
    expect(seasonFor(day(2030, 12, 1))).toBe('thanksgiving');
    expect(seasonFor(day(2030, 12, 2))).toBe('christmas');
  });

  it('is christmas from 1 to 26 December', () => {
    expect(seasonFor(day(2026, 11, 30))).toBe('none');
    expect(seasonFor(day(2026, 12, 1))).toBe('christmas');
    expect(seasonFor(day(2026, 12, 26))).toBe('christmas');
    expect(seasonFor(day(2026, 12, 27))).toBe('none');
  });

  it('is lunar-new-year for the 15 days from the table date', () => {
    // Lunar New Year 2026 is 17 February; 2028 is 26 January.
    expect(seasonFor(day(2026, 2, 16))).toBe('none');
    expect(seasonFor(day(2026, 2, 17))).toBe('lunar-new-year');
    expect(seasonFor(day(2026, 3, 3))).toBe('lunar-new-year');
    expect(seasonFor(day(2026, 3, 4))).toBe('none');
    expect(seasonFor(day(2028, 1, 25))).toBe('none');
    expect(seasonFor(day(2028, 1, 26))).toBe('lunar-new-year');
    expect(seasonFor(day(2028, 2, 9))).toBe('lunar-new-year');
    expect(seasonFor(day(2028, 2, 10))).toBe('none');
  });

  it('has no lunar-new-year outside the table', () => {
    expect(seasonFor(day(2036, 2, 1))).toBe('none');
  });

  it('is none on an ordinary day', () => {
    expect(seasonFor(day(2026, 7, 14))).toBe('none');
  });

  it('goes by the calendar day, not the time of day', () => {
    expect(seasonFor(new Date(2026, 9, 15, 0, 0))).toBe('halloween');
    expect(seasonFor(new Date(2026, 9, 31, 23, 59))).toBe('halloween');
  });
});

describe('weatherFor', () => {
  it('gives the same weather all day on the same date', () => {
    for (const date of everyDay(2026, 3)) {
      const morning = new Date(date);
      morning.setHours(0, 1);
      const night = new Date(date);
      night.setHours(23, 59);
      expect(weatherFor(morning)).toBe(weatherFor(night));
      expect(weatherFor(date)).toBe(weatherFor(new Date(date)));
    }
  });

  it('never snows in July', () => {
    for (let year = 2026; year <= 2035; year++) {
      for (const date of everyDay(year, 7)) {
        expect(weatherFor(date)).not.toBe('snow');
      }
    }
  });

  it('can snow in winter', () => {
    const winter = [2026, 2027, 2028].flatMap((year) =>
      [1, 2, 12].flatMap((m) => everyDay(year, m)),
    );
    expect(winter.map(weatherFor)).toContain('snow');
  });

  it('is mostly sunny', () => {
    const year = [...Array(12).keys()].flatMap((m) => everyDay(2026, m + 1));
    const sunny = year.filter((date) => weatherFor(date) === 'sunny').length;
    expect(sunny / year.length).toBeGreaterThan(0.5);
  });
});

describe('currentConditions', () => {
  const july = day(2026, 7, 14);

  it('uses the date when there are no overrides', () => {
    expect(currentConditions(july, '')).toEqual({
      season: DEFAULT_SEASON,
      weather: weatherFor(july),
    });
  });

  it('honours ?season= and ?weather=', () => {
    expect(currentConditions(july, '?season=christmas&weather=snow')).toEqual({
      season: 'christmas',
      weather: 'snow',
    });
    expect(currentConditions(july, '?season=lunar-new-year').season).toBe('lunar-new-year');
    expect(currentConditions(july, '?weather=storm').weather).toBe('storm' satisfies Weather);
  });

  it('ignores values that are not a season or a weather', () => {
    expect(currentConditions(july, '?season=summer&weather=hail')).toEqual({
      season: DEFAULT_SEASON,
      weather: weatherFor(july),
    });
    expect(currentConditions(july, '?season=&weather=SUNNY')).toEqual({
      season: DEFAULT_SEASON,
      weather: weatherFor(july),
    });
  });

  it('shows Christmas by default when no holiday is on', () => {
    expect(seasonFor(july)).toBe('none');
    expect(DEFAULT_SEASON).toBe('christmas');
    expect(currentConditions(day(2026, 11, 30), '').season).toBe('christmas');
  });

  it('lets other holidays take over on their dates', () => {
    expect(currentConditions(day(2026, 10, 31), '').season).toBe('halloween');
  });

  it('turns the default off with ?season=none', () => {
    expect(currentConditions(july, '?season=none').season).toBe('none');
  });
});

describe('toggledSeasonSearch', () => {
  it('turns Christmas off when it is on', () => {
    expect(toggledSeasonSearch('', 'christmas')).toBe('?season=none');
  });

  it('turns Christmas on from any other season', () => {
    expect(toggledSeasonSearch('?season=none', 'none')).toBe('?season=christmas');
    expect(toggledSeasonSearch('', 'halloween')).toBe('?season=christmas');
  });

  it('keeps other parameters', () => {
    expect(toggledSeasonSearch('?time=night&season=christmas', 'christmas')).toBe(
      '?time=night&season=none',
    );
  });
});
