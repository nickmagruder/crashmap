import { expect, test, type Page } from '@playwright/test'

// The critical path after a deploy: the page loads without uncaught errors,
// the map renders, crashes load (the count appears), the page itself doesn't
// scroll, the public API answers, and search engines get the right
// tags. The full manual checklist stays in AGENTS.md ("Smoke testing").

async function expectPageNotToScroll(page: Page, state: string) {
  const { scrollHeight, innerHeight } = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }))
  expect(scrollHeight, `page height with ${state}`).toBeLessThanOrEqual(innerHeight)
}

test('the map page loads, renders the map and shows a crash count', async ({ page, isMobile }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))

  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  await expect(page).toHaveTitle(/CrashMap/)

  await expect(page.locator('canvas.mapboxgl-canvas')).toBeVisible({ timeout: 30_000 })

  // The desktop sidebar shows the count; on mobile it's in the filter overlay.
  if (!isMobile) {
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /\d[\d,]* crashes/ })
        .first()
    ).toBeVisible({
      timeout: 30_000,
    })
  }

  expect(errors, `uncaught page errors:\n${errors.join('\n')}`).toEqual([])
})

// On desktop, hidden text that escapes a panel's scroll area makes the whole
// page scroll (#234). The mobile overlays are `fixed`, so text escaping their
// scroll areas doesn't: there this only catches something else making the page
// too tall. Each check waits for the panel's content, which loads after the map.
test("the page doesn't scroll with the panels open", async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.locator('canvas.mapboxgl-canvas')).toBeVisible({ timeout: 30_000 })

  const infoContent = page.getByRole('heading', { name: 'Data Disclaimer' })

  if (!isMobile) {
    // Both desktop panels are open by default.
    await expect(infoContent).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Filters' })).toBeVisible()
    await expectPageNotToScroll(page, 'the info and filter panels open')
    return
  }

  await page.getByRole('button', { name: 'Open about' }).click()
  await expect(infoContent).toBeVisible()
  await expectPageNotToScroll(page, 'the info overlay open')
  await page.getByRole('button', { name: 'Close', exact: true }).click()

  await page.getByRole('button', { name: 'Open filters' }).click()
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible()
  await expectPageNotToScroll(page, 'the filter overlay open')
})

test('the GraphQL API answers a filter-options query', async ({ request }) => {
  const res = await request.post('/api/graphql', {
    data: { query: '{ filterOptions { states minDate maxDate } }' },
  })
  expect(res.status()).toBe(200)
  const body = (await res.json()) as {
    data?: { filterOptions?: { states: string[]; minDate: string; maxDate: string } }
  }
  expect(body.data?.filterOptions?.states).toContain('Washington')
  expect(body.data?.filterOptions?.maxDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
})

test('search engines get a canonical URL, a sharing card, robots.txt and a sitemap', async ({
  page,
  request,
}) => {
  // A filtered URL must still name the bare home page as the original.
  await page.goto('/?severity=Death')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /^https:\/\/crashmap\.io\/?$/
  )
  // Production must stay indexable. Staging has this tag on purpose, so this fails there.
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0)

  const image = await page.locator('meta[property="og:image"]').getAttribute('content')
  // The tag names crashmap.io; fetch the same path from the site under test.
  const { pathname, search } = new URL(image ?? '')
  const card = await request.get(pathname + search)
  expect(card.status()).toBe(200)
  expect(card.headers()['content-type']).toBe('image/png')

  const robots = await request.get('/robots.txt')
  expect(await robots.text()).toContain('Sitemap: https://crashmap.io/sitemap.xml')
  const sitemap = await request.get('/sitemap.xml')
  expect(await sitemap.text()).toContain('<loc>https://crashmap.io/</loc>')
})
