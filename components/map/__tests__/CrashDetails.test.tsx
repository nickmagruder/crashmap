// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { CrashDetails, type SelectedCrash } from '@/components/map/CrashDetails'

const crash: SelectedCrash = {
  longitude: -122.3,
  latitude: 47.6,
  colliRptNum: 'E123456',
  severity: 'Death',
  injuryType: 'Dead at Scene',
  mode: 'Bicyclist',
  crashDate: '2025-10-26',
  time: '8:15 AM',
  involvedPersons: 2,
  city: 'Seattle',
  county: 'King',
  jurisdiction: 'Seattle Police',
}

const empty: SelectedCrash = {
  longitude: -122.3,
  latitude: 47.6,
  colliRptNum: null,
  severity: null,
  injuryType: null,
  mode: null,
  crashDate: null,
  time: null,
  involvedPersons: null,
  city: null,
  county: null,
  jurisdiction: null,
}

afterEach(() => vi.unstubAllGlobals())

describe('CrashDetails', () => {
  it('shows every field', () => {
    const { container } = renderWithFilters(<CrashDetails crash={crash} />)
    const text = container.textContent
    for (const value of [
      'October 26, 2025',
      '8:15 AM',
      'Dead at Scene',
      'Bicyclist',
      'Seattle, King',
      'Seattle Police',
      '2 involved',
      'Report #: E123456',
    ]) {
      expect(text).toContain(value)
    }
  })

  it('leaves out missing fields, keeping only the map links', () => {
    const { container } = renderWithFilters(<CrashDetails crash={empty} />)
    expect(container.textContent).toBe(
      'Open in Apple Maps (opens in new window)Open Street View (opens in new window)'
    )
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('falls back to the severity when there is no injury type', () => {
    const { container } = renderWithFilters(
      <CrashDetails crash={{ ...empty, severity: 'Death' }} />
    )
    expect(container.textContent).toContain('Death')
  })

  it('links the report number and both maps to the right place', () => {
    renderWithFilters(<CrashDetails crash={crash} />)
    const href = (name: RegExp) => screen.getByRole('link', { name }).getAttribute('href')
    expect(href(/^E123456/)).toBe('https://wrecr.wsp.wa.gov/wrecr/order')
    expect(href(/^Open in Apple Maps/)).toBe('https://maps.apple.com/?ll=47.6,-122.3&z=20')
    expect(href(/^Open Street View/)).toBe(
      'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=47.6,-122.3'
    )
  })

  it('announces a copied report number and names the button after it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    renderWithFilters(<CrashDetails crash={crash} />)
    const status = screen.getByRole('status')
    expect(status.textContent).toBe('')
    expect(status.className).toBe('sr-only')

    const copy = screen.getByRole('button', { name: 'Copy report number' })
    await act(async () => {
      fireEvent.click(copy)
    })
    expect(writeText).toHaveBeenCalledWith('E123456')
    expect(status.textContent).toBe('Report number copied')
    expect(copy.getAttribute('aria-label')).toBe('Report number copied')
  })
})
