import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { severityMarks, type Basemap } from '@/lib/crashColors'

const LIGHT_LEVELS = {
  None: '#6b7280',
  'Minor Injury': '#f08a4b',
  'Major Injury': '#c4471c',
  Death: '#7a1308',
}
const DARK_LEVELS = {
  None: '#9ca3af',
  'Minor Injury': '#a8462a',
  'Major Injury': '#e2703f',
  Death: '#ffc2a1',
}
const ACCESSIBLE = {
  None: '#44AA99',
  'Minor Injury': '#DDCC77',
  'Major Injury': '#CC6677',
  Death: '#332288',
}
const BASEMAPS: Basemap[] = ['light', 'dark', 'satellite']

/** The land color of `light-v11` and `dark-v11`, as `ARCHITECTURE.md` records them. */
const LAND = { light: hslToHex(220, 3, 99), dark: hslToHex(0, 0, 16) }

function hslToHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

/** WCAG 2.1 relative luminance of a `#rrggbb` color. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/** The custom property `name` in the top-level rule `selector` of `app/globals.css`. */
function cssVar(selector: ':root' | '\\.dark', name: string): string | undefined {
  const css = readFileSync(path.resolve(import.meta.dirname, '../../app/globals.css'), 'utf8')
  const rule = css.match(new RegExp(`^${selector} \\{([^}]*)\\}`, 'm'))?.[1]
  return rule?.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]
}

/** The level colors the rest of the app uses, as fills by severity. */
function levelVars(selector: ':root' | '\\.dark') {
  return {
    None: cssVar(selector, 'level-none'),
    'Minor Injury': cssVar(selector, 'level-1'),
    'Major Injury': cssVar(selector, 'level-2'),
    Death: cssVar(selector, 'level-3'),
  }
}

describe('severityMarks', () => {
  it.each([
    ['light', LIGHT_LEVELS],
    ['dark', DARK_LEVELS],
    ['satellite', DARK_LEVELS],
  ] as const)('fills the %s basemap with its level colors', (basemap, levels) => {
    expect(severityMarks(basemap, false).fill).toEqual(levels)
  })

  it.each(BASEMAPS)('returns the accessible fills on the %s basemap', (basemap) => {
    expect(severityMarks(basemap, true).fill).toEqual(ACCESSIBLE)
  })

  // Mapbox can't read CSS variables, so this stops the map and the rest of the app drifting apart.
  it('fills with the level colors of app/globals.css', () => {
    expect(severityMarks('light', false).fill).toEqual(levelVars(':root'))
    expect(severityMarks('dark', false).fill).toEqual(levelVars('\\.dark'))
  })

  it.each(['light', 'dark'] as const)('draws the %s basemap at the base opacities', (basemap) => {
    expect(severityMarks(basemap, false).opacity).toEqual({
      None: 0.5,
      'Minor Injury': 0.55,
      'Major Injury': 0.7,
      Death: 0.85,
    })
  })

  it('draws every level 0.15 more opaque on satellite imagery', () => {
    expect(severityMarks('satellite', false).opacity).toEqual({
      None: 0.5 + 0.15,
      'Minor Injury': 0.55 + 0.15,
      'Major Injury': 0.7 + 0.15,
      Death: 0.85 + 0.15,
    })
  })

  it('outlines in the theme foreground, and in white on satellite', () => {
    expect(severityMarks('light', false).outline).toBe(cssVar(':root', 'foreground'))
    expect(severityMarks('dark', false).outline).toBe(cssVar('\\.dark', 'foreground'))
    expect(severityMarks('satellite', false).outline).toBe('#ffffff')
  })

  it.each(['light', 'dark'] as const)('outlines at 3:1 or more on the %s basemap', (basemap) => {
    expect(contrast(severityMarks(basemap, false).outline, LAND[basemap])).toBeGreaterThanOrEqual(3)
  })

  // Satellite imagery has no one color, so the browser checks sample it.
  it('outlines at 3:1 or more on dark ground in satellite view', () => {
    expect(contrast(severityMarks('satellite', false).outline, LAND.dark)).toBeGreaterThanOrEqual(3)
  })
})
