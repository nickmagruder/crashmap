import type { SeverityBucket } from '@/context/FilterContext'

type ColorMap = Record<SeverityBucket, string>

/** What the map is drawn on: the light or dark street style, or satellite imagery. */
export type Basemap = 'light' | 'dark' | 'satellite'

/**
 * Standard severity color palette.
 * Rendered bottom-to-top: None → Minor → Major → Death.
 */
const STANDARD_COLORS: ColorMap = {
  None: '#C5E1A5',
  'Minor Injury': '#FDD835',
  'Major Injury': '#F57C00',
  Death: '#B71C1C',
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
    fill: accessible ? ACCESSIBLE_COLORS : STANDARD_COLORS,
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
