import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteMetadata'

// Nothing is disallowed: crawlers need /api/graphql to render the page, and a blocked page's
// noindex tag is never read (see app/sentry-example-page/layout.tsx).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
