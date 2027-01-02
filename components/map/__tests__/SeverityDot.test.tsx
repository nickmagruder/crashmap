// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { SeverityFilter } from '@/components/filters/SeverityFilter'
import { InfoPanelContent } from '@/components/info/InfoPanelContent'
import type { SelectedCrash } from '@/components/map/CrashDetails'
import { CrashPopup } from '@/components/map/CrashPopup'
import { SeverityDot } from '@/components/map/SeverityDot'
import type { FilterAction, SeverityBucket } from '@/context/FilterContext'

vi.mock('react-map-gl/mapbox', () => ({
  Popup: ({ children }: { children: ReactNode }) => children,
}))

afterEach(cleanup)

const ACCESSIBLE_ON: FilterAction[] = [{ type: 'SET_ACCESSIBLE_COLORS', payload: true }]

// No theme provider here, so the dots are drawn for the light basemap.
const STANDARD = {
  Death: '#7a1308',
  'Major Injury': '#c4471c',
  'Minor Injury': '#f08a4b',
  None: '#6b7280',
}
const SATELLITE_STANDARD = {
  Death: '#ffc2a1',
  'Major Injury': '#e2703f',
  'Minor Injury': '#a8462a',
  None: '#9ca3af',
}
const ACCESSIBLE = {
  Death: '#332288',
  'Major Injury': '#CC6677',
  'Minor Injury': '#DDCC77',
  None: '#44AA99',
}
const SIZE = { Death: 14, 'Major Injury': 12, 'Minor Injury': 11, None: 10 }
const OPACITY = { Death: 0.85, 'Major Injury': 0.7, 'Minor Injury': 0.55, None: 0.5 }
const SATELLITE_ON: FilterAction[] = [{ type: 'SET_SATELLITE', payload: true }]
const BUCKETS: SeverityBucket[] = ['Death', 'Major Injury', 'Minor Injury', 'None']

/** jsdom reports inline hex colors as rgb(), and rgba() when they're translucent. */
function rgb(hex: string, alpha = 1): string {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')
  return alpha === 1 ? `rgb(${channels})` : `rgba(${channels}, ${alpha})`
}

/** The fill carries the map's opacity, so that the outline stays opaque. */
function expected(colors: typeof STANDARD, bucket: SeverityBucket, offset = 0) {
  return {
    width: `${SIZE[bucket]}px`,
    height: `${SIZE[bucket]}px`,
    color: rgb(colors[bucket], Number((OPACITY[bucket] + offset).toFixed(2))),
    border: '1px solid var(--foreground)',
    opacity: '',
    hidden: 'true',
  }
}

/** The dots inside `root`, in document order. */
function dots(root: ParentNode) {
  return [...root.querySelectorAll<HTMLElement>('[data-severity]')].map((dot) => ({
    width: dot.style.width,
    height: dot.style.height,
    color: dot.style.backgroundColor,
    border: dot.style.border,
    opacity: dot.style.opacity,
    hidden: dot.getAttribute('aria-hidden'),
  }))
}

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

const popup = (overrides: Partial<SelectedCrash> = {}) => (
  <CrashPopup crash={{ ...crash, ...overrides }} onClose={() => {}} />
)

describe.each([
  { name: 'off', actions: [] as FilterAction[], colors: STANDARD },
  { name: 'on', actions: ACCESSIBLE_ON, colors: ACCESSIBLE },
])('with accessible colors $name', ({ actions, colors }) => {
  it.each(BUCKETS)('gives the %s dot its color, size and opacity', (bucket) => {
    const { container } = renderWithFilters(<SeverityDot bucket={bucket} />, actions)
    expect(dots(container)).toEqual([expected(colors, bucket)])
  })

  it('draws the same dots in the severity filter', () => {
    const { container } = renderWithFilters(<SeverityFilter />, actions)
    expect(dots(container)).toEqual(BUCKETS.map((bucket) => expected(colors, bucket)))
  })

  it('draws the same dots in the map key', () => {
    renderWithFilters(<InfoPanelContent />, actions)
    const key = screen.getByRole('heading', { name: 'Map Key' }).parentElement!
    expect(within(key).getAllByRole('listitem')).toHaveLength(4)
    expect(dots(key)).toEqual(BUCKETS.map((bucket) => expected(colors, bucket)))
  })

  it.each(BUCKETS)('draws the same %s dot in the crash popup', (bucket) => {
    const { container } = renderWithFilters(popup({ severity: bucket }), actions)
    expect(dots(container)).toEqual([expected(colors, bucket)])
  })
})

describe('in satellite view', () => {
  // A white outline would vanish on a light panel, so the dot keeps the page's.
  it.each(BUCKETS)('gives the %s dot the imagery fill, opacity and page outline', (bucket) => {
    const { container } = renderWithFilters(<SeverityDot bucket={bucket} />, SATELLITE_ON)
    expect(dots(container)).toEqual([expected(SATELLITE_STANDARD, bucket, 0.15)])
  })
})

describe('crash popup', () => {
  it('popup uses the accessible palette when it is on', () => {
    const { container } = renderWithFilters(popup(), ACCESSIBLE_ON)
    expect(dots(container)[0].color).toBe(rgb('#332288', OPACITY.Death))
  })

  // `rawToBucket` passes an unmapped database value through, so the popup can get one.
  it.each([null, 'Something New'])('draws a gray dot for severity %s', (severity) => {
    const { container } = renderWithFilters(popup({ severity }), ACCESSIBLE_ON)
    expect(dots(container)).toEqual([
      {
        width: '10px',
        height: '10px',
        color: rgb('#999999'),
        border: '1px solid rgba(0, 0, 0, 0.15)',
        opacity: '',
        hidden: 'true',
      },
    ])
  })
})
