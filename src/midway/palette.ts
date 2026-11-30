import { theme } from '../carnival';
import type { Season } from '../carnival/season';
import { christmasPalette, isChristmas } from './christmas';

const { colors } = theme;

/**
 * The midway map's palette. Tent reds, creams and golds come from the carnival
 * theme; the sky, grass, paths and other scenery shades only the map uses live
 * here. The scenery is drawn in daylight; `times` darkens it towards night.
 */
export const palette = {
  haze: '#5fc3b8',

  grass: '#a5c43a',
  grassDark: '#8aab2a',
  grassEdge: '#7a9a22',
  grassLight: '#b6d24c',
  path: '#f3e28e',
  pathShade: '#e2cd70',
  hedge: '#6f9a2c',
  hedgeDark: '#5a8122',
  hedgeLight: '#86b236',
  shadow: 'rgba(60, 90, 10, 0.28)',

  red: colors.stripeA,
  redShade: '#b8283a',
  cream: colors.stripeB,
  creamShade: '#e3d9c2',
  gold: colors.accent,
  goldShade: '#e0a91c',
  blue: '#2b8ccc',
  blueShade: '#1f6aa0',
  sky2: colors.water,
  pink: '#f59ac0',
  pinkShade: '#e076a4',
  purple: '#c084fc',
  wood: colors.wood,
  woodDark: '#6b4429',
  woodLight: '#b7834f',
  board: '#c8955b',
  metal: '#e9e4f2',
  metalShade: '#b9b0cc',
  ink: colors.background,
  opening: '#4a2a28',
  closed: '#a99cc4',
  closedShade: '#8a7daa',
  white: '#ffffff',

  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1035', '#a55728', '#e6c35c', '#6b4429'],
  shirts: [colors.water, '#7bd389', '#b48ee0', colors.danger, '#2b8ccc', colors.stripeB],
  pants: ['#2d3a6b', '#3b2a4f', '#5a4a3a'],
  bunting: [colors.stripeA, colors.accent, '#2b8ccc', colors.stripeB],
  balloons: [colors.stripeA, colors.accent, '#2b8ccc', colors.water, '#f59ac0'],

  /** Light from tent windows and string lights after dark. */
  windowLit: '#ffc861',
  bulb: colors.accent,
  bulbCore: '#fff4c2',

  /**
   * How the midway looks at each time of day. `shade` is laid over the whole
   * scene at `shadeAlpha`; by day it is clear.
   */
  times: {
    day: {
      skyHigh: '#1f9bd6',
      sky: '#38b4e6',
      cloud: '#bfeafc',
      cloudShade: '#94d8f4',
      shade: '#c2456b',
      shadeAlpha: 0,
      lights: 0,
    },
    sunset: {
      skyHigh: '#6a4c9c',
      sky: '#f79a5b',
      cloud: '#ffd1a8',
      cloudShade: '#f0a487',
      shade: '#c2456b',
      shadeAlpha: 0.16,
      lights: 0.6,
    },
    night: {
      skyHigh: '#0b0a2a',
      sky: '#2e2670',
      cloud: '#4a4680',
      cloudShade: '#3a3670',
      shade: colors.background,
      shadeAlpha: 0.55,
      lights: 1,
    },
  },
} as const;

/** The ground colours that replace the grass: the open field, the plots inside the hedge, path edges and tufts. */
export interface GroundColors {
  field: string;
  plot: string;
  edge: string;
  tuft: string;
}

/** Snow lying on the ground at Christmas, with a faint blue in the shadows. */
export const snowGround: GroundColors = {
  field: '#e9f1f8',
  plot: '#f7faff',
  edge: '#d3e2ef',
  tuft: '#bfd3e5',
};

/** The colours a season can change on the map: the bunting, the paths and the ground. */
export interface SeasonColors {
  bunting: readonly string[];
  path: string;
  /** Laid over the paths at `frostAlpha`; with no frost, the paths are as they are. */
  frost?: string;
  frostAlpha?: number;
  /** Replaces the grass; with no ground, the grass is as it is. */
  ground?: GroundColors;
}

const christmasColors: SeasonColors = { ...christmasPalette, ground: snowGround };

/** The bunting, path and ground colours for a season. Only Christmas changes them. */
export function seasonColors(season: Season): SeasonColors {
  return isChristmas(season) ? christmasColors : palette;
}
