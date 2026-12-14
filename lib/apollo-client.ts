import { HttpLink } from '@apollo/client/link/http'
import { ApolloClient, registerApolloClient } from '@apollo/client-integration-nextjs'
import { makeApolloCache } from '@/lib/apollo-cache'

// RSC / Server Component client
// NEXT_PUBLIC_APP_URL must be set in production (e.g. https://crashmap.onrender.com)
export const { getClient, query, PreloadQuery } = registerApolloClient(() => {
  return new ApolloClient({
    cache: makeApolloCache(),
    link: new HttpLink({
      uri: `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/api/graphql`,
    }),
  })
})
