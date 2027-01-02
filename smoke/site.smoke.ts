import { expect, test, type Page } from '@playwright/test'

// The critical path after a deploy: the page loads without uncaught errors,
// the map renders, crashes load (the count appears), the page itself doesn't
// scroll, the public API answers, and search engines get the right
// tags. The full manual checklist stays in AGENTS.md ("Smoke testing").

const STAGING_HOST = 'crashmap-staging.onrender.com'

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

  // The desktop sidebar shows the count; on mobile it's in the filter sheet.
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
// page scroll (#234). The mobile sheets are `fixed`, so text escaping their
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
  await expect(page.getByRole('dialog', { name: 'About CrashMap' })).toBeVisible()
  await expect(infoContent).toBeVisible()
  await expectPageNotToScroll(page, 'the about sheet open')
  await page.getByRole('button', { name: 'Close', exact: true }).click()

  await page.getByRole('button', { name: 'Open filters' }).click()
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible()
  await expectPageNotToScroll(page, 'the filter sheet open')
})

// Mapbox only measures its space again by itself when the window resizes, but the desktop panels
// load after the map and can shrink that space (#339).
test('the map fits its space', async ({ page, isMobile }) => {
  await page.goto('/')
  const canvas = page.locator('canvas.mapboxgl-canvas')
  const region = page.locator('#map-region')
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  if (!isMobile) {
    await expect(page.getByRole('heading', { name: 'Data Disclaimer' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Filters' })).toBeVisible()
  }

  const width = (el: Element) => el.clientWidth
  const expectMapToFit = async (state: string) => {
    const regionWidth = await region.evaluate(width)
    await expect.poll(() => canvas.evaluate(width), `map width ${state}`).toBe(regionWidth)
  }
  await expectMapToFit('after loading')

  // Whether the panels arrive late depends on timing, so also shrink the space on purpose.
  await region.evaluate((el) => {
    el.style.maxWidth = '300px'
  })
  await expect.poll(() => region.evaluate(width)).toBe(300)
  await expectMapToFit('after its space shrinks')
})

// Vitest runs without a DOM by default, so the panels' focus is checked here.
test('keyboard focus follows the panels', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.locator('canvas.mapboxgl-canvas')).toBeVisible({ timeout: 30_000 })
  const openFilters = page.getByRole('button', { name: 'Open filters' })
  const closeFilters = page.getByRole('button', { name: 'Close filters' })

  if (!isMobile) {
    await closeFilters.press('Enter')
    await expect(openFilters).toBeFocused()
    await openFilters.press('Enter')
    await expect(closeFilters).toBeFocused()

    const infoPanel = page.getByRole('complementary', { name: /CrashMap$/ })
    const openAbout = page.getByRole('button', { name: 'Open about panel' })
    await infoPanel.getByRole('button', { name: 'Close' }).press('Enter')
    await expect(openAbout).toBeFocused()
    await openAbout.press('Enter')
    await expect(page.getByRole('group', { name: 'About this app' })).toBeFocused()
    await infoPanel.getByRole('button', { name: 'Support this App' }).press('Enter')
    await expect(page.getByRole('group', { name: 'Support this app' })).toBeFocused()
    return
  }

  await openFilters.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Filters' })
  // The sheet's code loads on first use.
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused({ timeout: 15_000 })
  // Shift+Tab from the first control wraps to the end of the sheet, not to the page behind it.
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(openFilters).toBeFocused()
})

test('widening the window closes the filter sheet and keeps the about sheet', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The sheets are mobile only')
  await page.goto('/')
  await expect(page.locator('canvas.mapboxgl-canvas')).toBeVisible({ timeout: 30_000 })
  const { width, height } = page.viewportSize()!
  const dialog = page.getByRole('dialog')

  const openFilters = page.getByRole('button', { name: 'Open filters' })
  await openFilters.press('Enter')
  await expect(dialog).toBeVisible({ timeout: 15_000 })

  await page.setViewportSize({ width: 1000, height })
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('#map-region')).toBeFocused()

  await page.setViewportSize({ width, height })
  await expect(page.getByRole('heading', { name: 'Filters' })).toHaveCount(0)
  await expect(openFilters).toBeVisible()
  await expect(dialog).toHaveCount(0)

  const openAbout = page.getByRole('button', { name: 'Open about', exact: true })
  await openAbout.press('Enter')
  await expect(dialog).toBeVisible({ timeout: 15_000 })

  await page.setViewportSize({ width: 1000, height })
  await expect(dialog).toHaveCount(0)
  const panel = page.getByRole('complementary', { name: 'About CrashMap' })
  await expect(panel.getByRole('button', { name: 'Close' })).toBeFocused()

  await page.setViewportSize({ width, height })
  await expect(openAbout).toBeFocused()
  await expect(dialog).toHaveCount(0)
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
  baseURL,
}) => {
  // A filtered URL must still name the bare home page as the original.
  await page.goto('/?severity=Death')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /^https:\/\/crashmap\.io\/?$/
  )
  // Staging is kept out of search results on purpose; everywhere else must stay indexable.
  const noindex = page.locator('meta[name="robots"][content*="noindex"]')
  if (new URL(baseURL!).hostname === STAGING_HOST) await expect(noindex).toBeAttached()
  else await expect(noindex).toHaveCount(0)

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
