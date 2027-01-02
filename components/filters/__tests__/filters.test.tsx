// @vitest-environment jsdom
import { ApolloClient, ApolloLink, Observable } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { DateFilter } from '@/components/filters/DateFilter'
import { GeographicFilter } from '@/components/filters/GeographicFilter'
import { MapOptions } from '@/components/filters/MapOptions'
import { ModeFilter } from '@/components/filters/ModeFilter'
import { SeverityFilter } from '@/components/filters/SeverityFilter'
import { FilterProvider } from '@/context/FilterContext'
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

describe('date presets', () => {
  it.each([
    ['90d', '90d'],
    ['YTD', 'ytd'],
    ['1yr', '1y'],
    ['Last Year', 'last-year'],
    ['3yrs', '3y'],
  ] as const)('%s selects the %s preset', async (name, preset) => {
    // Starting with no date, because pressing the selected preset clears it.
    const { state } = renderWithFilters(<DateFilter />, [{ type: 'CLEAR_DATE' }])

    await userEvent.click(screen.getByRole('button', { name }))

    expect(state().dateFilter).toEqual({ type: 'preset', preset })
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
