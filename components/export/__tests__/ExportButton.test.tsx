import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ExportButton } from '@/components/export/ExportButton'
import { CrashLayer } from '@/components/map/CrashLayer'
import type { Button } from '@/components/ui/button'
import { initialState, type CrashFilterInput, type FilterState } from '@/context/FilterContext'

type QueryOptions = { variables: { filter: CrashFilterInput }; skip: boolean }

const mocks = vi.hoisted(() => ({
  filterState: undefined as unknown,
  button: undefined as unknown,
  useQuery: vi.fn(),
  fetchCrashes: vi.fn(),
  downloadCsv: vi.fn(),
}))

vi.mock('@/context/FilterContext', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useFilterContext: () => ({
    filterState: mocks.filterState,
    dispatch: () => undefined,
  }),
}))
vi.mock('@apollo/client/react', () => ({
  useQuery: mocks.useQuery,
  useLazyQuery: () => [mocks.fetchCrashes, { loading: false }],
}))
vi.mock('react-map-gl/mapbox', () => ({
  useMap: () => ({ current: undefined }),
  Source: () => null,
  Layer: () => null,
}))
vi.mock('@/lib/csv-export', () => ({ generateCsv: () => 'csv', downloadCsv: mocks.downloadCsv }))
vi.mock('@/components/ui/button', () => ({
  Button: (props: ComponentProps<typeof Button>) => {
    mocks.button = props
    return null
  },
}))

const viewport = { minLat: 47.5, minLng: -122.4, maxLat: 47.7, maxLng: -122.2 }

const filtered: FilterState = {
  ...initialState,
  mode: 'Bicyclist',
  county: 'King',
  city: 'Mercer Island',
  dateFilter: { type: 'range', startDate: '2025-01-01', endDate: '2025-06-30' },
}

function renderExportButton(filterState: FilterState) {
  mocks.filterState = filterState
  renderToStaticMarkup(<ExportButton />)
  return mocks.button as { disabled: boolean; onClick: () => Promise<void> }
}

/** Clicks Export and returns the filter it sent and the filename it saved. */
async function exportCsv(filterState: FilterState) {
  await renderExportButton(filterState).onClick()
  const [options] = mocks.fetchCrashes.mock.lastCall as [QueryOptions]
  const [, filename] = mocks.downloadCsv.mock.lastCall as [string, string]
  return { filter: options.variables.filter, filename }
}

/** Renders the map's crash layer and returns the options it queries with. */
function mapQuery(filterState: FilterState) {
  mocks.filterState = filterState
  renderToStaticMarkup(<CrashLayer />)
  const [, options] = mocks.useQuery.mock.lastCall as [unknown, QueryOptions]
  return options
}

const mapFilter = (filterState: FilterState) => mapQuery(filterState).variables.filter

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useQuery.mockReturnValue({ loading: false })
  mocks.fetchCrashes.mockResolvedValue({ data: { crashes: { items: [] } } })
})

describe('ExportButton with "Update search as map moves" off', () => {
  // A leftover viewport from an earlier use of the mode must not limit the export
  const state = { ...filtered, updateWithMovement: false, viewport }

  it('exports the state, county and city the map shows', async () => {
    const { filter } = await exportCsv(state)
    expect(filter).toStrictEqual(mapFilter(state))
    expect(filter).toMatchObject({ state: 'Washington', county: 'King', city: 'Mercer Island' })
    expect(filter).not.toHaveProperty('bbox')
  })

  it('names the state, county, city and dates in the filename', async () => {
    const { filename } = await exportCsv(state)
    expect(filename).toMatch(
      /^crashmap-washington-king-mercer-island-2025-01-01-2025-06-30-\d{4}-\d{2}-\d{2}\.csv$/
    )
  })
})

describe('ExportButton with "Update search as map moves" on', () => {
  const state = { ...filtered, updateWithMovement: true, viewport }

  it('exports the visible area the map shows, whatever the state, county and city', async () => {
    const { filter } = await exportCsv(state)
    expect(filter).toStrictEqual(mapFilter(state))
    expect(filter).toMatchObject({ mode: 'Bicyclist', bbox: viewport })
    expect(filter).not.toHaveProperty('state')
    expect(filter).not.toHaveProperty('county')
    expect(filter).not.toHaveProperty('city')
  })

  it('leaves the state, county and city out of the filename', async () => {
    const { filename } = await exportCsv(state)
    expect(filename).toMatch(/^crashmap-2025-01-01-2025-06-30-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  it('is disabled until the visible area is known', () => {
    expect(renderExportButton({ ...state, viewport: null }).disabled).toBe(true)
    expect(renderExportButton(state).disabled).toBe(false)
  })
})

describe('ExportButton when the map loads no crashes', () => {
  const dataBounds = { minDate: '2015-01-01', maxDate: '2026-11-30' }
  const preset: FilterState['dateFilter'] = { type: 'preset', preset: '1y' }

  it.each<[string, Partial<FilterState>]>([
    ['no dates are selected', { dateFilter: { type: 'none' }, dataBounds }],
    ['a date preset is waiting for the date bounds', { dateFilter: preset, dataBounds: null }],
    ['every severity is unchecked', { severity: [], includeNoInjury: false }],
  ])('is disabled when %s', (_, overrides) => {
    for (const updateWithMovement of [false, true]) {
      const state = { ...filtered, updateWithMovement, viewport, ...overrides }
      expect(mapQuery(state).skip).toBe(true)
      expect(renderExportButton(state).disabled).toBe(true)
    }
  })

  it.each<[string, Partial<FilterState>]>([
    ['a year', { dateFilter: { type: 'year', year: 2025 }, dataBounds: null }],
    ['a date range', { dataBounds: null }],
    ['a date preset, once the date bounds load', { dateFilter: preset, dataBounds }],
  ])('is enabled with %s', (_, overrides) => {
    const state = { ...filtered, ...overrides }
    expect(mapQuery(state).skip).toBe(false)
    expect(renderExportButton(state).disabled).toBe(false)
  })
})
