import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  dismiss: vi.fn(),
  filterState: {} as Record<string, unknown>,
  query: {} as { data?: unknown; error?: Error },
}))

// A static render skips effects, and the toast is raised in one, so run them right away.
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useEffect: (effect: () => void) => effect(),
}))
vi.mock('sonner', () => ({
  toast: { error: mocks.error, dismiss: mocks.dismiss, warning: vi.fn() },
}))
vi.mock('@apollo/client/react', () => ({ useQuery: () => mocks.query }))
vi.mock('@/context/FilterContext', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/context/FilterContext')>()),
  useFilterContext: () => ({ filterState: mocks.filterState, dispatch: vi.fn() }),
}))
vi.mock('@/components/map/MapContainer', () => ({ MapContainer: () => null }))
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }))

import { AppShell } from '@/components/layout/AppShell'
import {
  DATE_RANGE_ERROR_MESSAGE,
  DATE_RANGE_ERROR_TOAST_ID,
} from '@/components/layout/DateRangeErrorToast'
import { initialState } from '@/context/FilterContext'

const bounds = { minDate: '2015-01-01', maxDate: '2026-10-31' }
const preset = { type: 'preset', preset: '1y' }

/** Renders the app shell and returns what it did with the date range toast. */
function render(query: typeof mocks.query, state: Record<string, unknown> = {}) {
  mocks.error.mockClear()
  mocks.dismiss.mockClear()
  mocks.query = query
  mocks.filterState = { ...initialState, dateFilter: preset, dataBounds: null, ...state }
  renderToStaticMarkup(<AppShell />)
  return {
    shown: mocks.error.mock.calls,
    dismissed: mocks.dismiss.mock.calls.flat().includes(DATE_RANGE_ERROR_TOAST_ID),
  }
}

const failed = { error: new Error('Failed to fetch') }
const loaded = { data: { filterOptions: bounds } }

describe('DateRangeErrorToast', () => {
  beforeEach(() => {
    // The timer in AppShell's map resize effect has nothing to do here.
    vi.stubGlobal('setTimeout', vi.fn())
    return () => vi.unstubAllGlobals()
  })

  it('shows one lasting message when the request fails', () => {
    expect(render(failed)).toEqual({
      shown: [[DATE_RANGE_ERROR_MESSAGE, { id: DATE_RANGE_ERROR_TOAST_ID, duration: Infinity }]],
      dismissed: false,
    })
  })

  it('shows nothing while the request loads', () => {
    expect(render({}).shown).toEqual([])
  })

  it('shows nothing when the request succeeds', () => {
    expect(render(loaded, { dataBounds: bounds }).shown).toEqual([])
  })

  it('clears if the range loads after a failure', () => {
    expect(render(failed).shown).toHaveLength(1)
    expect(render(loaded, { dataBounds: bounds })).toEqual({ shown: [], dismissed: true })
  })

  it.each([
    ['a custom range, which loads crashes without it', { type: 'range', ...bounds }],
    ['no dates, which has its own warning', { type: 'none' }],
  ])('clears for %s', (_, dateFilter) => {
    expect(render(failed, { dateFilter })).toEqual({ shown: [], dismissed: true })
  })
})
