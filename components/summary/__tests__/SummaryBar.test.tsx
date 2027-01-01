import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SummaryBar } from '@/components/summary/SummaryBar'

const render = (...args: Parameters<typeof SummaryBar>) => renderToStaticMarkup(SummaryBar(...args))

describe('SummaryBar', () => {
  it('hides badge emoji from screen readers and reads the words instead', () => {
    const html = render({
      activeFilters: [
        { icon: '🚶🏽‍♀️', srText: 'Pedestrians' },
        { icon: '📍', text: 'Viewport' },
      ],
    })
    expect(html).toContain('<span aria-hidden="true">🚶🏽‍♀️</span>')
    expect(html).toContain('<span class="sr-only">Pedestrians</span>')
    expect(html).toContain('<span aria-hidden="true" class="mr-1">📍</span>Viewport')
  })

  it('draws each active filter as a tag', () => {
    const html = render({ activeFilters: [{ icon: '📍', text: 'Viewport' }, { text: 'King' }] })
    const tag = '<li><span data-slot="tag" class="[^"]*">'
    expect(html).toMatch(
      new RegExp(`${tag}<span aria-hidden="true" class="mr-1">📍</span>Viewport</span></li>`)
    )
    expect(html).toMatch(new RegExp(`${tag}King</span></li>`))
  })

  it('introduces the badges and lists them so screen readers pause between them', () => {
    const html = render({ activeFilters: [{ text: '1 Year' }, { text: 'King' }] })
    expect(html).toContain('<span class="sr-only">Active filters: </span>')
    expect(html).toMatch(/<ul role="list"[^>]*><li>.*1 Year.*<\/li><li>.*King.*<\/li><\/ul>/)
  })

  it('renders two badges with the same text, such as a county and city of the same name', () => {
    const html = render({ activeFilters: [{ text: 'Spokane' }, { text: 'Spokane' }] })
    expect(html.match(/<li>/g)).toHaveLength(2)
  })

  it('shows no loading spinner (the centered map overlay does that)', () => {
    expect(render({ activeFilters: [{ text: '1 Year' }] })).not.toContain('animate-spin')
  })

  it('renders no list when there are no active filters', () => {
    expect(render({ activeFilters: [] })).not.toContain('<ul')
  })

  it('announces the crash count when no open panel shows it', () => {
    expect(render({ announcedCount: 1234 })).toMatch(
      /<p role="status"[^>]*class="sr-only">1,234 crashes<\/p>/
    )
    expect(render({ announcedCount: 0 })).toContain('>0 crashes</p>')
  })

  it('keeps the count region in the page, empty, while a panel shows the count', () => {
    expect(render({ announcedCount: null })).toMatch(/<p role="status"[^>]*><\/p>/)
  })

  it('keeps the actions out of the live regions', () => {
    const html = render({ activeFilters: [{ text: '1 Year' }], actions: 'Export' })
    expect(html).toMatch(/<\/ul><\/div><div[^>]*>.*Export<\/div>/)
  })
})
