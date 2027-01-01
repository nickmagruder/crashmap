import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { CrashPopup, type SelectedCrash } from '@/components/map/CrashPopup'
import { FilterProvider } from '@/context/FilterContext'

const popupProps = vi.hoisted(() => vi.fn())
vi.mock('react-map-gl/mapbox', () => ({
  Popup: ({ children, ...props }: { children: ReactNode }) => {
    popupProps(props)
    return children
  },
}))

const crash: SelectedCrash = {
  longitude: -122.3,
  latitude: 47.6,
  colliRptNum: 'E123456',
  severity: 'Death',
  injuryType: 'Fatal',
  mode: 'Bicyclist',
  crashDate: '2025-10-26',
  time: '8:15 AM',
  involvedPersons: 2,
  city: 'Seattle',
  county: 'King',
  jurisdiction: 'Seattle Police',
}

// The popup's severity dot follows the accessible colors setting.
const render = () =>
  renderToStaticMarkup(
    <FilterProvider>
      <CrashPopup crash={crash} onClose={() => {}} />
    </FilterProvider>
  )

describe('CrashPopup', () => {
  it('names the crash details, makes them focusable and turns off the focus move Mapbox makes', () => {
    const html = render()
    expect(popupProps).toHaveBeenCalledWith(expect.objectContaining({ focusAfterOpen: false }))
    expect(html).toMatch(/^<div role="group" aria-label="Crash details" tabindex="-1"/)
  })

  it('has a live region ready to announce a copied report number', () => {
    const html = render()
    expect(html).toContain('aria-label="Copy report number"')
    expect(html).toContain('<span role="status" class="sr-only"></span>')
  })
})
