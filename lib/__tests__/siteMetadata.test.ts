import { describe, it, expect } from 'vitest'
import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import { metadata as sentryPageMetadata } from '@/app/sentry-example-page/layout'
import {
  robotsFor,
  serializeJsonLd,
  SITE_DESCRIPTION,
  SITE_TITLE,
  siteJsonLd,
} from '../siteMetadata'

describe('title and description', () => {
  // Search results cut titles near 60 characters and descriptions near 160.
  it('fit in a search result', () => {
    expect(SITE_TITLE.length).toBeLessThanOrEqual(60)
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(160)
  })
})

describe('robotsFor', () => {
  it('keeps staging out of search results', () => {
    expect(robotsFor('staging')).toEqual({ index: false, follow: false })
  })

  it.each(['production', 'development', 'local'] as const)('adds no tag for %s', (environment) => {
    expect(robotsFor(environment)).toBeUndefined()
  })
})

describe('robots.txt and sitemap.xml', () => {
  it('blocks nothing, so crawlers can call /api/graphql and read noindex tags', () => {
    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/' },
      sitemap: 'https://crashmap.io/sitemap.xml',
    })
  })

  it('lists only the home page', () => {
    expect(sitemap()).toEqual([{ url: 'https://crashmap.io/' }])
  })
})

describe('the Sentry example page', () => {
  it('is kept out of search results', () => {
    expect(sentryPageMetadata.robots).toEqual({ index: false, follow: false })
  })
})

describe('serializeJsonLd', () => {
  it('escapes < so a value cannot close the script tag', () => {
    const html = serializeJsonLd({ name: '</script><script>alert(1)</script>' })
    expect(html).not.toContain('<')
    expect(JSON.parse(html)).toEqual({ name: '</script><script>alert(1)</script>' })
  })

  it('round-trips the site data', () => {
    expect(JSON.parse(serializeJsonLd(siteJsonLd))).toEqual(siteJsonLd)
  })
})
