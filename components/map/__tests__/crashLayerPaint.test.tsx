// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CrashLayer } from '@/components/map/CrashLayer'

const mocks = vi.hoisted(() => ({
  filterState: { accessibleColors: false, satellite: false },
  resolvedTheme: 'light',
  layers: [] as { id: string; paint: unknown }[],
  // One object for every render, like Apollo's cache.
  result: { data: { crashes: { items: [], totalCount: 0 } }, loading: false },
}))
vi.mock('react-map-gl/mapbox', () => ({
  useMap: () => ({ current: undefined }),
  Source: ({ children }: { children: React.ReactNode }) => children,
  Layer: (props: { id: string; paint: unknown }) => {
    mocks.layers.push({ id: props.id, paint: props.paint })
    return null
  },
}))
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: mocks.resolvedTheme }) }))
vi.mock('@apollo/client/react', () => ({ useQuery: () => mocks.result }))
vi.mock('@/context/FilterContext', () => ({
  useFilterContext: () => ({ filterState: mocks.filterState, dispatch: () => {} }),
  toCrashFilter: () => ({}),
  hasNoSeverity: () => false,
  skipsCrashQuery: () => false,
}))

const radius = (z5: number, z10: number, z15: number) => [
  'interpolate',
  ['linear'],
  ['zoom'],
  5,
  z5,
  10,
  z10,
  15,
  z15,
]

const paint = (color: string, opacity: number, circleRadius: unknown[], outline: string) => ({
  'circle-color': color,
  'circle-opacity': opacity,
  'circle-radius': circleRadius,
  'circle-stroke-color': outline,
  'circle-stroke-opacity': 1,
  'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 8, 0, 10, 1],
})

const LIGHT_LEVELS = ['#6b7280', '#f08a4b', '#c4471c', '#7a1308']
const DARK_LEVELS = ['#9ca3af', '#a8462a', '#e2703f', '#ffc2a1']
const ACCESSIBLE = ['#44AA99', '#DDCC77', '#CC6677', '#332288']

afterEach(cleanup)

beforeEach(() => {
  mocks.layers.length = 0
})

const LIGHT = {
  resolvedTheme: 'light',
  satellite: false,
  outline: '#101617',
  offset: 0,
  levels: LIGHT_LEVELS,
}
const DARK = {
  resolvedTheme: 'dark',
  satellite: false,
  outline: '#dfe6e6',
  offset: 0,
  levels: DARK_LEVELS,
}
const SATELLITE = {
  resolvedTheme: 'light',
  satellite: true,
  outline: '#ffffff',
  offset: 0.15,
  levels: DARK_LEVELS,
}

describe('crash layer paint', () => {
  it.each(
    [LIGHT, DARK, SATELLITE].flatMap((basemap) => [
      { ...basemap, accessibleColors: false, colors: basemap.levels },
      { ...basemap, accessibleColors: true, colors: ACCESSIBLE },
    ])
  )(
    'draws every level in $resolvedTheme mode, satellite $satellite, accessible $accessibleColors',
    ({ resolvedTheme, accessibleColors, satellite, colors, outline, offset }) => {
      mocks.resolvedTheme = resolvedTheme
      mocks.filterState = { accessibleColors, satellite }
      render(<CrashLayer />)
      expect(mocks.layers).toEqual([
        { id: 'crashes-none', paint: paint(colors[0], 0.5 + offset, radius(1, 5, 9), outline) },
        {
          id: 'crashes-minor',
          paint: paint(colors[1], 0.55 + offset, radius(1.5, 6, 12), outline),
        },
        { id: 'crashes-major', paint: paint(colors[2], 0.7 + offset, radius(2, 7, 15), outline) },
        {
          id: 'crashes-death',
          paint: paint(colors[3], 0.85 + offset, radius(2.5, 8, 18), outline),
        },
      ])
    }
  )
})

describe('a change while the map is open', () => {
  it('repaints every level when the color mode, satellite view or palette changes', () => {
    mocks.resolvedTheme = 'light'
    mocks.filterState = { accessibleColors: false, satellite: false }
    const { rerender } = render(<CrashLayer />)
    const deathPaintAfter = (change: () => void) => {
      change()
      mocks.layers.length = 0
      rerender(<CrashLayer />)
      return mocks.layers.at(-1)?.paint
    }
    const deathRadius = radius(2.5, 8, 18)

    expect(deathPaintAfter(() => (mocks.resolvedTheme = 'dark'))).toEqual(
      paint(DARK_LEVELS[3], 0.85, deathRadius, DARK.outline)
    )
    expect(
      deathPaintAfter(() => (mocks.filterState = { accessibleColors: false, satellite: true }))
    ).toEqual(paint(DARK_LEVELS[3], 0.85 + 0.15, deathRadius, SATELLITE.outline))
    expect(
      deathPaintAfter(() => (mocks.filterState = { accessibleColors: true, satellite: true }))
    ).toEqual(paint(ACCESSIBLE[3], 0.85 + 0.15, deathRadius, SATELLITE.outline))
  })
})
