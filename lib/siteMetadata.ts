import type { Metadata } from 'next'
import type { SentryEnvironment } from '@/lib/sentryConfig'

/**
 * Name, address and description used by the page metadata, the sharing card, `robots.txt`,
 * `sitemap.xml` and the structured data. The production address is fixed on purpose: staging
 * and the onrender.com hostname serve the same pages and must name crashmap.io as the original.
 */
export const SITE_URL = 'https://crashmap.io'
export const SITE_NAME = 'CrashMap'
export const SITE_TITLE = 'CrashMap: Washington Bike & Pedestrian Crash Map'
export const SITE_DESCRIPTION =
  'Free interactive map of reported crashes involving cyclists and pedestrians in Washington State. Filter by date, severity, county and city.'
export const SOCIAL_IMAGE_ALT =
  'CrashMap: bike and pedestrian crashes in Washington State, with a color key for crash severity'

/**
 * Keeps staging out of search results. Production's onrender.com copy runs the same build, so it
 * can't be told apart here and relies on the canonical URL instead.
 */
export function robotsFor(environment: SentryEnvironment): Metadata['robots'] {
  return environment === 'staging' ? { index: false, follow: false } : undefined
}

/** schema.org data for the home page: the site, and the map as a free web application. */
export const siteJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      inLanguage: 'en-US',
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      applicationCategory: 'ReferenceApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
      spatialCoverage: { '@type': 'State', name: 'Washington' },
      creator: { '@type': 'Person', name: 'Nick Magruder', url: 'https://www.magruder.info/' },
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
  ],
}

/** Serializes JSON-LD for an inline `<script>`; escaping `<` stops a value from closing the tag. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
