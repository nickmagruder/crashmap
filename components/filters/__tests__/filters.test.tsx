// @vitest-environment jsdom
import { ApolloClient, ApolloLink, Observable } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useEffect, type ReactElement } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { DateFilter } from '@/components/filters/DateFilter'
import { GeographicFilter } from '@/components/filters/GeographicFilter'
import { FilterSheet } from '@/components/filters/FilterSheet'
import { MapOptions } from '@/components/filters/MapOptions'
import { ModeFilter } from '@/components/filters/ModeFilter'
import { SeverityFilter } from '@/components/filters/SeverityFilter'
import {
  FilterProvider,
  useFilterContext,
  type FilterAction,
  type FilterState,
} from '@/context/FilterContext'
import { makeApolloCache } from '@/lib/apollo-cache'
import { decodeFilterParams } from '@/lib/filterUrlState'

const checkbox = (name: string) => screen.getByRole('checkbox', { name })

describe('severity filter', () => {
  it('removes only Major Injury when it is turned off', async () => {
    const { state } = renderWithFilters(<SeverityFilter />)

    await userEvent.click(checkbox('Major Injury'))

    expect(state().severity).toEqual(['Death', 'Minor Injury'])
    expect(state().includeNoInjury).toBe(false)

    await userEvent.click(checkbox('Major Injury'))

    expect(state().severity).toEqual(['Death', 'Minor Injury', 'Major Injury'])
  })

  it('flips includeNoInjury with No Injury / Unknown', async () => {
    const { state } = renderWithFilters(<SeverityFilter />)
    const severity = state().severity

    await userEvent.click(checkbox('No Injury / Unknown'))
    expect(state().includeNoInjury).toBe(true)

    await userEvent.click(checkbox('No Injury / Unknown'))
    expect(state().includeNoInjury).toBe(false)
    expect(state().severity).toEqual(severity)
  })
})

describe('location selects', () => {
  const select = (name: 'County' | 'City') => screen.getByRole('combobox', { name })

  it('sets the county and leaves the city alone', async () => {
    const { state } = renderWithFilters(<GeographicFilter />, [
      { type: 'SET_CITY', payload: 'Seattle' },
    ])

    await userEvent.selectOptions(select('County'), 'Pierce')

    expect(state().county).toBe('Pierce')
    expect(state().city).toBe('Seattle')
  })

  it('sets the city and leaves the county alone', async () => {
    const { state } = renderWithFilters(<GeographicFilter />, [
      { type: 'SET_COUNTY', payload: 'King' },
    ])

    await userEvent.selectOptions(select('City'), 'Tacoma')

    expect(state().city).toBe('Tacoma')
    expect(state().county).toBe('King')
  })

  it('clears the county and city with the "All" options', async () => {
    const { state } = renderWithFilters(<GeographicFilter />, [
      { type: 'SET_COUNTY', payload: 'King' },
      { type: 'SET_CITY', payload: 'Seattle' },
    ])

    await userEvent.selectOptions(select('County'), 'All counties')
    await userEvent.selectOptions(select('City'), 'All cities')

    expect(state().county).toBeNull()
    expect(state().city).toBeNull()
  })

  it('enables both while the search does not follow the map', () => {
    renderWithFilters(<GeographicFilter />)

    expect(select('County')).toHaveProperty('disabled', false)
    expect(select('City')).toHaveProperty('disabled', false)
  })

  it('disables both while the search follows the map', () => {
    renderWithFilters(<GeographicFilter />, [{ type: 'SET_UPDATE_WITH_MOVEMENT', payload: true }])

    expect(select('County')).toHaveProperty('disabled', true)
    expect(select('City')).toHaveProperty('disabled', true)
  })

  // A link written by hand can name a county that isn't in the list. The select must not say
  // "All counties" while that county still filters the map.
  it('shows a selected county and city that are not in the lists', () => {
    renderWithFilters(<GeographicFilter />, [
      { type: 'SET_COUNTY', payload: 'Kings' },
      { type: 'SET_CITY', payload: 'Seatle' },
    ])

    expect(select('County')).toHaveProperty('value', 'Kings')
    expect(select('City')).toHaveProperty('value', 'Seatle')
  })

  it('shows Loading… and is disabled until the options arrive', async () => {
    // Holds each query until the test answers it.
    const answers: (() => void)[] = []
    const link = new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          const lists =
            operation.operationName === 'GetCounties'
              ? { counties: ['King'] }
              : { cities: ['Seattle'] }
          answers.push(() => {
            observer.next({ data: { filterOptions: { __typename: 'FilterOptions', ...lists } } })
            observer.complete()
          })
        })
    )
    const client = new ApolloClient({ link, cache: makeApolloCache() })
    render(
      <ApolloProvider client={client}>
        <FilterProvider>
          <GeographicFilter />
        </FilterProvider>
      </ApolloProvider>
    )
    const options = (name: 'County' | 'City') =>
      Array.from((select(name) as HTMLSelectElement).options, (option) => ({
        text: option.text,
        selected: option.selected,
        disabled: option.disabled,
      }))

    for (const name of ['County', 'City'] as const) {
      expect(select(name)).toHaveProperty('disabled', true)
      expect(options(name)).toEqual([{ text: 'Loading…', selected: true, disabled: true }])
    }

    await act(async () => answers.forEach((answer) => answer()))

    expect(await screen.findByRole('option', { name: 'King' })).toBeDefined()
    expect(await screen.findByRole('option', { name: 'Seattle' })).toBeDefined()
    expect(screen.queryByRole('option', { name: 'Loading…' })).toBeNull()
    expect(select('County')).toHaveProperty('disabled', false)
    expect(select('City')).toHaveProperty('disabled', false)
  })
})

describe('map options', () => {
  const OPTIONS = [
    ['Update search as map moves', 'updateWithMovement'],
    ['Satellite view', 'satellite'],
    ['Accessible colors', 'accessibleColors'],
  ] as const
  const toggle = (name: string) => screen.getByRole('switch', { name })

  it.each(OPTIONS)('%s sets %s and no other', async (name, key) => {
    const { state } = renderWithFilters(<MapOptions />)
    const before = state()

    await userEvent.click(toggle(name))
    expect(state()).toEqual({ ...before, [key]: true })

    await userEvent.click(toggle(name))
    expect(state()).toEqual(before)
  })

  it.each(OPTIONS)('%s toggles from the keyboard', async (name, key) => {
    const { state } = renderWithFilters(<MapOptions />)

    toggle(name).focus()
    await userEvent.keyboard(' ')
    expect(state()[key]).toBe(true)

    await userEvent.keyboard('{Enter}')
    expect(state()[key]).toBe(false)
  })

  it.each(OPTIONS)('%s toggles from its label', async (name, key) => {
    const { state } = renderWithFilters(<MapOptions />)

    await userEvent.click(screen.getByText(name))

    expect(state()[key]).toBe(true)
  })

  it('describes the map movement switch with its helper text', async () => {
    renderWithFilters(<MapOptions />)
    const name = 'Update search as map moves'
    const description =
      'Showing crashes within the current viewport. Pan or zoom to update results.'

    expect(screen.queryByRole('switch', { description })).toBeNull()

    await userEvent.click(toggle(name))

    expect(screen.getByRole('switch', { description })).toBe(toggle(name))
  })
})

describe('date select', () => {
  const select = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Dates' })
  const shown = () => select().selectedOptions[0].text

  it('offers no date, the five presets and Custom', () => {
    renderWithFilters(<DateFilter />)

    expect(Array.from(select().options, (option) => option.text)).toEqual([
      'Choose dates',
      '90 Days',
      'YTD',
      '1 Year',
      'Last Year',
      '3 Years',
      'Custom',
    ])
  })

  it.each([
    ['90 Days', '90d'],
    ['YTD', 'ytd'],
    ['1 Year', '1y'],
    ['Last Year', 'last-year'],
    ['3 Years', '3y'],
  ] as const)('%s selects the %s preset', async (name, preset) => {
    // Starting with no date, so that every choice is a change.
    const { state } = renderWithFilters(<DateFilter />, [{ type: 'CLEAR_DATE' }])

    await userEvent.selectOptions(select(), name)

    expect(state().dateFilter).toEqual({ type: 'preset', preset })
    expect(shown()).toBe(name)
  })

  it.each([
    ['90 Days', { type: 'SET_DATE_PRESET', payload: '90d' }],
    [
      'Custom',
      { type: 'SET_DATE_RANGE', payload: { startDate: '2025-01-01', endDate: '2025-02-01' } },
    ],
    ['Custom', { type: 'SET_DATE_YEAR', payload: 2024 }],
    ['Choose dates', { type: 'CLEAR_DATE' }],
  ] as const)('shows %s for the date already set', (name, action) => {
    renderWithFilters(<DateFilter />, [action])

    expect(shown()).toBe(name)
  })

  it('offers both date inputs, without changing the filter, once Custom is chosen', async () => {
    const { state } = renderWithFilters(<DateFilter />)
    expect(screen.queryByLabelText('Start date')).toBeNull()
    const before = state().dateFilter

    await userEvent.selectOptions(select(), 'Custom')

    expect(state().dateFilter).toEqual(before)
    expect(shown()).toBe('Custom')
    expect(startDate()).toBeDefined()
    expect(endDate()).toBeDefined()
  })

  it('clears the date when Choose dates is chosen', async () => {
    const { state } = renderWithFilters(<DateFilter />)

    await userEvent.selectOptions(select(), 'Custom')
    await userEvent.selectOptions(select(), 'Choose dates')

    expect(state().dateFilter).toEqual({ type: 'none' })
    expect(shown()).toBe('Choose dates')
    expect(screen.queryByLabelText('Start date')).toBeNull()
  })
})

const startDate = () => screen.getByLabelText<HTMLInputElement>('Start date')
const endDate = () => screen.getByLabelText<HTMLInputElement>('End date')
// jsdom has no date picker or segments, so a whole value is set at once.
const enter = (input: HTMLInputElement, value: string) =>
  fireEvent.change(input, { target: { value } })

const BOUNDS: FilterAction = {
  type: 'SET_DATE_BOUNDS',
  payload: { minDate: '2015-01-01', maxDate: '2025-10-26' },
}
const RANGE: FilterAction = {
  type: 'SET_DATE_RANGE',
  payload: { startDate: '2025-01-01', endDate: '2025-02-01' },
}

/** Renders the date filter, and records each date the filter is given after the first. */
function renderDates(actions: FilterAction[], ui: ReactElement = <DateFilter />) {
  const seen: FilterState['dateFilter'][] = []
  function Changes() {
    const { dateFilter } = useFilterContext().filterState
    useEffect(() => {
      seen.push(dateFilter)
    }, [dateFilter])
    return null
  }
  const view = renderWithFilters(
    <>
      <Changes />
      {ui}
    </>,
    actions
  )
  const start = seen.length
  return { ...view, changes: () => seen.slice(start) }
}

describe('date inputs', () => {
  const select = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Dates' })

  it.each([
    ['a preset', { type: 'SET_DATE_PRESET', payload: '90d' }, '2025-07-28', '2025-10-26'],
    ['a range', RANGE, '2025-01-01', '2025-02-01'],
    ['a year', { type: 'SET_DATE_YEAR', payload: 2024 }, '2024-01-01', '2024-12-31'],
    ['no date', { type: 'CLEAR_DATE' }, '', ''],
  ] as const)('fills both inputs for %s', async (_, action, start, end) => {
    renderDates([BOUNDS, action])

    await userEvent.selectOptions(select(), 'Custom')

    expect(startDate().value).toBe(start)
    expect(endDate().value).toBe(end)
  })

  it('leaves the inputs empty for a preset when the bounds failed to load', async () => {
    renderDates([])

    await userEvent.selectOptions(select(), 'Custom')

    expect(startDate().value).toBe('')
    expect(endDate().value).toBe('')
  })

  it('applies several changes once, on leaving both inputs', async () => {
    const { changes } = renderDates([BOUNDS, RANGE])
    startDate().focus()
    enter(startDate(), '2025-01-02')
    enter(startDate(), '2025-01-03')
    await userEvent.tab()
    expect(document.activeElement).toBe(endDate())
    expect(changes()).toEqual([])
    enter(endDate(), '2025-03-01')

    await userEvent.tab()

    expect(changes()).toEqual([{ type: 'range', startDate: '2025-01-03', endDate: '2025-03-01' }])
  })

  it('applies on Enter, and not again on leaving', async () => {
    const { changes } = renderDates([BOUNDS, RANGE])
    endDate().focus()
    enter(endDate(), '2025-03-01')

    await userEvent.keyboard('{Enter}')
    expect(changes()).toEqual([{ type: 'range', startDate: '2025-01-01', endDate: '2025-03-01' }])

    await userEvent.tab()
    expect(changes()).toHaveLength(1)
  })

  it('sends nothing for an unchanged pair', async () => {
    const { changes } = renderDates([BOUNDS, { type: 'SET_DATE_PRESET', payload: '90d' }])
    await userEvent.selectOptions(select(), 'Custom')
    startDate().focus()

    await userEvent.keyboard('{Enter}')
    await userEvent.tab()
    await userEvent.tab()

    expect(changes()).toEqual([])
  })

  it('sends nothing for an incomplete pair', async () => {
    const { changes } = renderDates([BOUNDS, RANGE])
    startDate().focus()
    enter(startDate(), '')

    await userEvent.keyboard('{Enter}')

    expect(changes()).toEqual([])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each([
    ['2025-03-01', '2025-02-01', 'Start date must be on or before the end date.', 'End date'],
    ['2014-01-01', '2025-02-01', 'Dates must be between 01/01/2015 and 10/26/2025.', 'Start date'],
    ['2025-01-01', '2026-02-01', 'Dates must be between 01/01/2015 and 10/26/2025.', 'End date'],
  ])('shows why %s to %s is invalid, on the field', async (start, end, message, field) => {
    const { changes } = renderDates([BOUNDS, RANGE])
    endDate().focus()
    enter(startDate(), start)
    enter(endDate(), end)

    await userEvent.keyboard('{Enter}')

    expect(changes()).toEqual([])
    expect(screen.getByRole('alert').textContent).toBe(message)
    const marked = screen.getByLabelText(field)
    expect(marked.getAttribute('aria-invalid')).toBe('true')
    expect(marked.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)

    // Putting the dates back takes the error away.
    enter(startDate(), '2025-01-01')
    enter(endDate(), '2025-02-01')
    await userEvent.keyboard('{Enter}')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each([
    ['fixing a start outside the data', 'Start date', '2014-01-01', '2025-01-05'],
    ['retyping the start under an order error', 'Start date', '2025-03-01', '0002-03-01'],
  ])('takes the error away while %s', async (_, field, bad, next) => {
    renderDates([BOUNDS, RANGE])
    startDate().focus()
    enter(startDate(), bad)
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('alert')).toBeDefined()

    enter(screen.getByLabelText<HTMLInputElement>(field), next)

    expect(screen.queryByRole('alert')).toBeNull()
    expect(startDate().getAttribute('aria-invalid')).toBeNull()
    expect(endDate().getAttribute('aria-invalid')).toBeNull()
  })

  it('drops unapplied dates when another date choice is made', async () => {
    renderDates([BOUNDS, RANGE])
    enter(startDate(), '2025-01-09')

    await userEvent.selectOptions(select(), '90 Days')
    await userEvent.selectOptions(select(), 'Custom')

    expect(startDate().value).toBe('2025-07-28')
  })

  it('applies a finished pair when the phone sheet closes', () => {
    // jsdom has no matchMedia; no match means a phone.
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    const onClose = vi.fn()
    onTestFinished(() => {
      vi.unstubAllGlobals()
    })
    const { changes } = renderDates([BOUNDS, RANGE], <FilterSheet open onClose={onClose} />)
    endDate().focus()
    enter(endDate(), '2025-03-01')

    // Unlike userEvent, this leaves focus where it is, as a tap does in some browsers.
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(changes()).toEqual([{ type: 'range', startDate: '2025-01-01', endDate: '2025-03-01' }])
  })
})

describe('mode select', () => {
  const select = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Mode' })

  it('offers All, Bicyclist and Pedestrian', () => {
    renderWithFilters(<ModeFilter />)

    expect(Array.from(select().options, (option) => option.text)).toEqual([
      'All',
      'Bicyclist',
      'Pedestrian',
    ])
  })

  it.each([
    ['All', null],
    ['Bicyclist', 'Bicyclist'],
    ['Pedestrian', 'Pedestrian'],
  ] as const)('%s sets the mode to %s', async (name, mode) => {
    // Starting on another mode, so that every choice is a change.
    const { state } = renderWithFilters(<ModeFilter />, [
      { type: 'SET_MODE', payload: mode === 'Bicyclist' ? 'Pedestrian' : 'Bicyclist' },
    ])

    await userEvent.selectOptions(select(), name)

    expect(state().mode).toBe(mode)
  })

  it('shows the mode from a shared link', () => {
    renderWithFilters(<ModeFilter />, [
      {
        type: 'INIT_FROM_URL',
        payload: decodeFilterParams(new URLSearchParams('mode=Pedestrian')),
      },
    ])

    expect(select().selectedOptions[0].text).toBe('Pedestrian')
  })
})

describe('filter accessibility', () => {
  const filters = (
    <>
      <ModeFilter />
      <DateFilter />
      <SeverityFilter />
      <GeographicFilter />
      <MapOptions />
    </>
  )

  it('has no axe violations', async () => {
    const { container } = renderWithFilters(filters)

    expect((await axe(container)).violations).toEqual([])
  })

  it('has no axe violations while the search follows the map', async () => {
    const { container } = renderWithFilters(filters, [
      { type: 'SET_UPDATE_WITH_MOVEMENT', payload: true },
    ])

    expect((await axe(container)).violations).toEqual([])
  })
})
