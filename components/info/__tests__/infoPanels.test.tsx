import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InfoPanel } from '@/components/info/InfoPanel'
import { InfoPanelBody } from '@/components/info/InfoPanelBody'
import { FilterProvider } from '@/context/FilterContext'

const noop = () => {}

function render(children: ReactNode) {
  return renderToStaticMarkup(<FilterProvider>{children}</FilterProvider>)
}

describe('info panels', () => {
  it('names the content after the open view, so moving focus there says what changed', () => {
    expect(render(<InfoPanelBody view="about" />)).toMatch(
      /^<div role="group" aria-label="About this app" tabindex="-1"/
    )
    expect(render(<InfoPanelBody view="support" />)).toMatch(
      /^<div role="group" aria-label="Support this app" tabindex="-1"/
    )
  })

  it('shows a focus ring on the content when the keyboard moves focus there', () => {
    expect(render(<InfoPanelBody view="about" />)).toMatch(/^<div [^>]*focus-visible:ring-2/)
  })

  // The server renders the column. AppShell.test covers the sheet, which needs a DOM.
  it.each([
    ['about', 'About CrashMap'],
    ['support', 'Support CrashMap'],
  ] as const)('names the panel after its view: %s', (view, name) => {
    const html = render(<InfoPanel view={view} open onClose={noop} />)
    expect(html).toContain(`aria-label="${name}"`)
    expect(html).toMatch(new RegExp(`<h2[^>]*>${name}</h2>`))
  })

  it('renders nothing while closed', () => {
    expect(render(<InfoPanel view="about" open={false} onClose={noop} />)).toBe(
      '<div class="contents"></div>'
    )
  })
})
