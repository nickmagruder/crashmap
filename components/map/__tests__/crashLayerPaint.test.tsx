import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CrashLayer } from '@/components/map/CrashLayer'

const mocks = vi.hoisted(() => ({
  filterState: { accessibleColors: false, satellite: false },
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

const paint = (color: string, opacity: number, circleRadius: unknown[]) => ({
  'circle-color': color,
  'circle-opacity': opacity,
  'circle-radius': circleRadius,
  'circle-stroke-width': 0,
})

const STANDARD = ['#C5E1A5', '#FDD835', '#F57C00', '#B71C1C']
const ACCESSIBLE = ['#44AA99', '#DDCC77', '#CC6677', '#332288']

beforeEach(() => {
  mocks.layers.length = 0
})

describe('crash layer paint', () => {
  it.each([
    { accessibleColors: false, satellite: false, colors: STANDARD, offset: 0 },
    { accessibleColors: true, satellite: false, colors: ACCESSIBLE, offset: 0 },
    { accessibleColors: false, satellite: true, colors: STANDARD, offset: 0.15 },
    { accessibleColors: true, satellite: true, colors: ACCESSIBLE, offset: 0.15 },
  ])(
    'draws every level with accessible colors $accessibleColors and satellite $satellite',
    ({ accessibleColors, satellite, colors, offset }) => {
      mocks.filterState = { accessibleColors, satellite }
      renderToStaticMarkup(<CrashLayer />)
      expect(mocks.layers).toEqual([
        { id: 'crashes-none', paint: paint(colors[0], 0.5 + offset, radius(1, 5, 9)) },
        { id: 'crashes-minor', paint: paint(colors[1], 0.55 + offset, radius(1.5, 6, 12)) },
        { id: 'crashes-major', paint: paint(colors[2], 0.7 + offset, radius(2, 7, 15)) },
        { id: 'crashes-death', paint: paint(colors[3], 0.85 + offset, radius(2.5, 8, 18)) },
      ])
    }
  )
})
