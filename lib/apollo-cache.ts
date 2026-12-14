import { InMemoryCache } from '@apollo/client-integration-nextjs'

/**
 * Shared Apollo InMemoryCache factory for both the browser provider and the RSC client.
 * `Query.filterOptions` is queried with different field subsets (states/years/dates, counties,
 * cities), so `merge: true` merges incoming fields instead of replacing the whole object.
 */
export function makeApolloCache() {
  return new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          filterOptions: {
            merge: true,
          },
        },
      },
      // Crash has a natural ID: colliRptNum (Apollo defaults to "id" or "_id")
      Crash: {
        keyFields: ['colliRptNum'],
      },
      // Wrapper and aggregate types have no natural ID — skip normalization
      CrashResult: { keyFields: false },
      CrashStats: { keyFields: false },
      FilterOptions: { keyFields: false },
      ModeStat: { keyFields: false },
      SeverityStat: { keyFields: false },
      CountyStat: { keyFields: false },
    },
  })
}
