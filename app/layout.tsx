import type { Metadata } from 'next'
import { Suspense } from 'react'
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'
import { ApolloProvider } from './apollo-provider'
import { ThemeProvider } from '@/components/theme-provider'
import { FilterProvider } from '@/context/FilterContext'
import { FilterUrlSync } from '@/components/FilterUrlSync'
import { Toaster } from '@/components/app-toaster'
import { SENTRY_ENVIRONMENT } from '@/lib/sentryConfig'
import { robotsFor, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/siteMetadata'
import 'mapbox-gl/dist/mapbox-gl.css'
import './globals.css'

const plexSans = IBM_Plex_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
})

const plexMono = IBM_Plex_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
  // Only the summary bar's filter tags use mono, so don't preload it ahead of the body text.
  preload: false,
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: '/',
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image' },
  robots: robotsFor(SENTRY_ENVIRONMENT),
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>💥</text></svg>",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plexSans.variable} ${plexMono.variable}`}
    >
      <body className="antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ApolloProvider>
            <FilterProvider>
              <a
                href="#map-region"
                className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:rounded focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md focus:outline-hidden focus:ring-2 focus:ring-ring"
              >
                Skip to main content
              </a>
              <Suspense fallback={null}>
                <FilterUrlSync />
              </Suspense>
              {children}
              <Toaster />
            </FilterProvider>
          </ApolloProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
