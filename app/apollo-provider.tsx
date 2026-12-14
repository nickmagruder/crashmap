'use client'

import { HttpLink } from '@apollo/client/link/http'
import { ApolloClient, ApolloNextAppProvider } from '@apollo/client-integration-nextjs'
import { makeApolloCache } from '@/lib/apollo-cache'

function makeClient() {
  const httpLink = new HttpLink({ uri: '/api/graphql' })

  return new ApolloClient({
    cache: makeApolloCache(),
    link: httpLink,
  })
}

export function ApolloProvider({ children }: React.PropsWithChildren) {
  return <ApolloNextAppProvider makeClient={makeClient}>{children}</ApolloNextAppProvider>
}
