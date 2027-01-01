import type { SeverityBucket } from '@/context/FilterContext'

type ColorMap = Record<SeverityBucket, string>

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

/** The palette for the "accessible colors" setting. */
export function severityColors(accessible: boolean): ColorMap {
  return accessible ? ACCESSIBLE_COLORS : STANDARD_COLORS
}

/** How strongly each level is drawn, on the map and on every dot that stands for it. */
export const SEVERITY_OPACITY: Record<SeverityBucket, number> = {
  None: 0.5,
  'Minor Injury': 0.55,
  'Major Injury': 0.7,
  Death: 0.85,
}

/** A severity that is none of the four levels, such as a new value in an import. */
export const UNKNOWN_SEVERITY_COLOR = '#999'
