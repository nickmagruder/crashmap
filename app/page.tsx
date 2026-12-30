import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/AppShell'
import { serializeJsonLd, siteJsonLd } from '@/lib/siteMetadata'

// Set here, not in the layout, so other routes don't inherit `/` as their canonical URL.
export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

export default function Home() {
  return (
    <div style={{ width: '100%', height: '100dvh' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(siteJsonLd) }}
      />
      <AppShell />
    </div>
  )
}
