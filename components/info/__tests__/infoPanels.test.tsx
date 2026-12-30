import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { InfoOverlay } from '@/components/info/InfoOverlay'
import { InfoPanelBody } from '@/components/info/InfoPanelBody'
import { InfoSidePanel } from '@/components/info/InfoSidePanel'
import { FilterProvider } from '@/context/FilterContext'

const noop = () => {}

function render(children: ReactNode) {
  return renderToStaticMarkup(<FilterProvider>{children}</FilterProvider>)
}

describe('info panels', () => {
  it('names the content after the open view, so moving focus there says what changed', () => {
    expect(render(<InfoPanelBody view="info" />)).toMatch(
      /^<div role="group" aria-label="About this app" tabindex="-1"/
    )
    expect(render(<InfoPanelBody view="support" />)).toMatch(
      /^<div role="group" aria-label="Support this app" tabindex="-1"/
    )
  })

  it('shows a focus ring on the content when the keyboard moves focus there', () => {
    expect(render(<InfoPanelBody view="info" />)).toMatch(/^<div [^>]*focus-visible:ring-2/)
  })

  it('makes the desktop panel a landmark named by its heading', () => {
    const html = render(<InfoSidePanel onClose={noop} />)
    expect(html).toMatch(/^<aside aria-labelledby="info-panel-title"/)
    expect(html).toMatch(/<h2 id="info-panel-title"[^>]*>.*CrashMap<\/h2>/)
  })

  // Radix links the title to the dialog in the browser, so the smoke test checks the name.
  it('makes the mobile overlay a modal dialog', () => {
    const html = render(<InfoOverlay onClose={noop} />)
    expect(html).toMatch(/<div role="dialog"[^>]*aria-modal="true"/)
  })
})
