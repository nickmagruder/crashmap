import type { SeverityBucket } from '@/context/FilterContext'

type ColorMap = Record<SeverityBucket, string>

/** What the map is drawn on: the light or dark street style, or satellite imagery. */
export type Basemap = 'light' | 'dark' | 'satellite'

/**
 * Standard severity fills: the `--level-none` and `--level-1` to `--level-3` colors of
 * `app/globals.css`, which Mapbox can't read itself. The further a level is from the basemap, the
 * more severe it is, so the ramp runs dark on light and light on dark.
 * Rendered bottom-to-top: None → Minor → Major → Death.
 */
const LIGHT_LEVELS: ColorMap = {
  None: '#6b7280',
  'Minor Injury': '#f08a4b',
  'Major Injury': '#c4471c',
  Death: '#7a1308',
}

const DARK_LEVELS: ColorMap = {
  None: '#9ca3af',
  'Minor Injury': '#a8462a',
  'Major Injury': '#e2703f',
  Death: '#ffc2a1',
}

/** Satellite imagery is mostly dark, so it takes the dark fills. */
const STANDARD_COLORS: Record<Basemap, ColorMap> = {
  light: LIGHT_LEVELS,
  dark: DARK_LEVELS,
  satellite: DARK_LEVELS,
}

/**
 * Accessible severity color palette — Paul Tol Muted scheme.
 * Distinguishable under all forms of color vision deficiency
 * (protanopia, deuteranopia, tritanopia).
 */
const ACCESSIBLE_COLORS: ColorMap = {
  None: '#44AA99',
  'Minor Injury': '#DDCC77',
  'Major Injury': '#CC6677',
  Death: '#332288',
}

/** How strongly each level is drawn on the light and dark basemaps. */
const OPACITY: Record<SeverityBucket, number> = {
  None: 0.5,
  'Minor Injury': 0.55,
  'Major Injury': 0.7,
  Death: 0.85,
}

/** Satellite imagery is busy, so every level is drawn this much more opaque on it. */
const SATELLITE_BOOST = 0.15

/** The theme's `--foreground` on the street styles, which Mapbox can't read itself. */
const OUTLINE: Record<Basemap, string> = {
  light: '#101617',
  dark: '#dfe6e6',
  satellite: '#ffffff',
}

/**
 * How dots look on a basemap: the outline, always opaque, and each level's fill and the fill's
 * opacity. `accessible` is the "accessible colors" setting.
 */
export function severityMarks(
  basemap: Basemap,
  accessible: boolean
): { outline: string; fill: ColorMap; opacity: Record<SeverityBucket, number> } {
  const boost = basemap === 'satellite' ? SATELLITE_BOOST : 0
  return {
    outline: OUTLINE[basemap],
    fill: accessible ? ACCESSIBLE_COLORS : STANDARD_COLORS[basemap],
    opacity: {
      None: OPACITY.None + boost,
      'Minor Injury': OPACITY['Minor Injury'] + boost,
      'Major Injury': OPACITY['Major Injury'] + boost,
      Death: OPACITY.Death + boost,
    },
  }
}

/** A severity that is none of the four levels, such as a new value in an import. */
export const UNKNOWN_SEVERITY_COLOR = '#999'
