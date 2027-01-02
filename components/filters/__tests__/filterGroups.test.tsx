import type { ReactNode } from 'react'
import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DateFilter } from '@/components/filters/DateFilter'
import { GeographicFilter } from '@/components/filters/GeographicFilter'
import { MapOptions } from '@/components/filters/MapOptions'
import { ModeFilter } from '@/components/filters/ModeFilter'
import { SeverityFilter } from '@/components/filters/SeverityFilter'
import { FilterProvider } from '@/context/FilterContext'
import { GET_CITIES, GET_COUNTIES } from '@/lib/graphql/queries'

function render(children: ReactNode, { geoLoaded = true } = {}) {
  const client = new ApolloClient({
    link: ApolloLink.empty(),
    cache: new InMemoryCache(),
    ssrMode: true,
  })
  if (geoLoaded) {
    const variables = { state: 'Washington' }
    client.writeQuery({
      query: GET_COUNTIES,
      variables,
      data: { filterOptions: { __typename: 'FilterOptions', counties: ['King'] } },
    })
    client.writeQuery({
      query: GET_CITIES,
      variables,
      data: { filterOptions: { __typename: 'FilterOptions', cities: ['Seattle'] } },
    })
  }
  return renderToStaticMarkup(
    <ApolloProvider client={client}>
      <FilterProvider>{children}</FilterProvider>
    </ApolloProvider>
  )
}

/** The text of the element that names each element with `role`. */
function namesOf(html: string, role: string): (string | undefined)[] {
  const tags = html.match(new RegExp(`<[^>]*role="${role}"[^>]*>`, 'g')) ?? []
  return tags.map((tag) => {
    const id = tag.match(/aria-labelledby="([^"]+)"/)?.[1]
    return html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))?.[1]
  })
}

/** The legend of each `fieldset`. */
function legendsOf(html: string): (string | undefined)[] {
  return Array.from(
    html.matchAll(/<fieldset[^>]*><legend[^>]*>([^<]*)<\/legend>/g),
    (match) => match[1]
  )
}

describe('filter group names', () => {
  it('labels the mode select', () => {
    const html = render(<ModeFilter />)
    const id = html.match(/<select[^>]* id="([^"]*)"/)?.[1]

    expect(id).toBeTruthy()
    expect(html).toMatch(new RegExp(`<label[^>]* for="${id}"[^>]*>Mode</label>`))
  })

  it('names the date and severity groups', () => {
    expect(namesOf(render(<DateFilter />), 'group')).toEqual(['Date'])
    expect(legendsOf(render(<SeverityFilter />))).toEqual(['Severity'])
  })

  it('names the location and map option groups', () => {
    expect(namesOf(render(<GeographicFilter />), 'group')).toEqual(['Location'])
    expect(legendsOf(render(<MapOptions />))).toEqual(['Map options'])
  })

  it('names the location group while the counties and cities load', () => {
    expect(namesOf(render(<GeographicFilter />, { geoLoaded: false }), 'group')).toEqual([
      'Location',
    ])
  })
})
