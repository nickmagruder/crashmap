import { describe, it, expect, vi, afterEach } from 'vitest'
import { makeApolloCache } from '../apollo-cache'
import { GET_FILTER_OPTIONS, GET_COUNTIES, GET_CITIES } from '../graphql/queries'

describe('makeApolloCache', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('merges Query.filterOptions across GetFilterOptions, GetCounties, and GetCities without cache-loss warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const cache = makeApolloCache()

    cache.writeQuery({
      query: GET_FILTER_OPTIONS,
      data: {
        filterOptions: {
          __typename: 'FilterOptions',
          states: ['Washington'],
          years: [2024, 2025],
          minDate: '2024-01-01',
          maxDate: '2025-12-31',
        },
      },
    })

    cache.writeQuery({
      query: GET_COUNTIES,
      variables: { state: 'Washington' },
      data: {
        filterOptions: {
          __typename: 'FilterOptions',
          counties: ['King', 'Pierce'],
        },
      },
    })

    cache.writeQuery({
      query: GET_CITIES,
      variables: { state: 'Washington', county: 'King' },
      data: {
        filterOptions: {
          __typename: 'FilterOptions',
          cities: ['Seattle', 'Bellevue'],
        },
      },
    })

    expect(warnSpy).not.toHaveBeenCalled()

    expect(cache.readQuery({ query: GET_FILTER_OPTIONS })).toEqual({
      filterOptions: {
        __typename: 'FilterOptions',
        states: ['Washington'],
        years: [2024, 2025],
        minDate: '2024-01-01',
        maxDate: '2025-12-31',
      },
    })

    expect(
      cache.readQuery({
        query: GET_COUNTIES,
        variables: { state: 'Washington' },
      })
    ).toEqual({
      filterOptions: {
        __typename: 'FilterOptions',
        counties: ['King', 'Pierce'],
      },
    })

    expect(
      cache.readQuery({
        query: GET_CITIES,
        variables: { state: 'Washington', county: 'King' },
      })
    ).toEqual({
      filterOptions: {
        __typename: 'FilterOptions',
        cities: ['Seattle', 'Bellevue'],
      },
    })
  })
})
