import type { Metadata } from 'next'

// A test page, so keep it out of search results.
export const metadata: Metadata = {
  title: 'Sentry example page',
  robots: { index: false, follow: false },
}

export default function SentryExampleLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children
}
