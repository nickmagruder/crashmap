import { useEffect, type ReactElement } from 'react'
import { ApolloClient, ApolloLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { render, type RenderResult } from '@testing-library/react'
import {
  FilterProvider,
  initialState,
  useFilterContext,
  type FilterAction,
  type FilterState,
} from '@/context/FilterContext'
import { makeApolloCache } from '@/lib/apollo-cache'
import { GET_CITIES, GET_COUNTIES } from '@/lib/graphql/queries'

/** A real Apollo client with the county and city lists already cached, and no network. */
function seededClient() {
  const client = new ApolloClient({ link: ApolloLink.empty(), cache: makeApolloCache() })
  const variables = { state: 'Washington' }
  client.writeQuery({
    query: GET_COUNTIES,
    variables,
    data: { filterOptions: { __typename: 'FilterOptions', counties: ['King', 'Pierce'] } },
  })
  client.writeQuery({
    query: GET_CITIES,
    variables,
    data: { filterOptions: { __typename: 'FilterOptions', cities: ['Seattle', 'Tacoma'] } },
  })
  return client
}

/**
 * Renders `ui` inside the filter and Apollo providers. `actions` set the starting state:
 * `FilterProvider` takes none, so a child dispatches them once it mounts.
 * `state()` returns the filter state as it is now.
 */
export function renderWithFilters(
  ui: ReactElement,
  actions: FilterAction[] = []
): RenderResult & { state(): FilterState } {
  let latest = initialState

  function Harness({ onState }: { onState: (state: FilterState) => void }) {
    const { filterState, dispatch } = useFilterContext()
    useEffect(() => actions.forEach(dispatch), [dispatch])
    useEffect(() => {
      onState(filterState)
    }, [filterState, onState])
    return null
  }

  const result = render(
    <ApolloProvider client={seededClient()}>
      <FilterProvider>
        <Harness onState={(state) => (latest = state)} />
        {ui}
      </FilterProvider>
    </ApolloProvider>
  )
  return { ...result, state: () => latest }
}
