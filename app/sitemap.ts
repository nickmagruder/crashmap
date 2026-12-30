import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteMetadata'

// One entry: filters live in the query string, and `/` is the canonical URL for all of them.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/` }]
}
