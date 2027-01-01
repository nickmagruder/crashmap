// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeAll, describe, expect, it } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { DateFilter } from '@/components/filters/DateFilter'
import { GeographicFilter } from '@/components/filters/GeographicFilter'
import { ModeToggle } from '@/components/filters/ModeToggle'
import { SeverityFilter } from '@/components/filters/SeverityFilter'

beforeAll(() => {
  // Radix Select uses these and jsdom has none of them.
  Element.prototype.scrollIntoView = () => {}
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.releasePointerCapture = () => {}
})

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

    await userEvent.click(select('County'))
    await userEvent.click(screen.getByRole('option', { name: 'Pierce' }))

    expect(state().county).toBe('Pierce')
    expect(state().city).toBe('Seattle')
  })

  it('sets the city and leaves the county alone', async () => {
    const { state } = renderWithFilters(<GeographicFilter />, [
      { type: 'SET_COUNTY', payload: 'King' },
    ])

    await userEvent.click(select('City'))
    await userEvent.click(screen.getByRole('option', { name: 'Tacoma' }))

    expect(state().city).toBe('Tacoma')
    expect(state().county).toBe('King')
  })

  it('clears the county and city with the "All" options', async () => {
    const { state } = renderWithFilters(<GeographicFilter />, [
      { type: 'SET_COUNTY', payload: 'King' },
      { type: 'SET_CITY', payload: 'Seattle' },
    ])

    await userEvent.click(select('County'))
    await userEvent.click(screen.getByRole('option', { name: 'All counties' }))
    await userEvent.click(select('City'))
    await userEvent.click(screen.getByRole('option', { name: 'All cities' }))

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

describe('mode choices', () => {
  it.each([
    ['All modes', null],
    ['Bicyclists only', 'Bicyclist'],
    ['Pedestrians only', 'Pedestrian'],
  ] as const)('%s sets the mode to %s', async (name, mode) => {
    // Starting on another mode, so that every choice is a change.
    const { state } = renderWithFilters(<ModeToggle />, [
      { type: 'SET_MODE', payload: mode === 'Bicyclist' ? 'Pedestrian' : 'Bicyclist' },
    ])

    await userEvent.click(screen.getByRole('radio', { name }))

    expect(state().mode).toBe(mode)
  })
})

describe('filter accessibility', () => {
  const filters = (
    <>
      <ModeToggle />
      <DateFilter />
      <SeverityFilter />
      <GeographicFilter />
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
