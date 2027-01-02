// @vitest-environment jsdom
// Crash details on the real page and map: which panel shows, and where focus goes. Only Mapbox is
// replaced, since jsdom can't draw it.
import { act, useImperativeHandle, useState, type Ref } from 'react'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { AppShell } from '@/components/layout/AppShell'

type MapClick = (event: { features: unknown[] }) => void

const mapbox = vi.hoisted(() => ({
  click: undefined as MapClick | undefined,
  zoom: 10.5,
  flights: [] as { zoom: number }[],
  theme: 'light',
}))

vi.mock('react-map-gl/mapbox', () => ({
  default: function FakeMap(props: { ref?: Ref<unknown>; onClick: MapClick }) {
    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
    useImperativeHandle(
      props.ref,
      () => ({
        getContainer: () => document.body,
        resize: () => {},
        getMap: () => ({
          getCanvas: () => canvas,
          getCenter: () => ({ lng: -122.3, lat: 47.6 }),
          getZoom: () => mapbox.zoom,
          getBearing: () => 0,
          getPitch: () => 0,
          flyTo: (options: { zoom: number }) => {
            mapbox.flights.push(options)
            mapbox.zoom = options.zoom
          },
        }),
      }),
      [canvas]
    )
    mapbox.click = props.onClick
    return <canvas ref={setCanvas} tabIndex={0} aria-label="Map canvas" />
  },
}))
vi.mock('next-themes', async (original) => ({
  ...(await original<typeof import('next-themes')>()),
  useTheme: () => ({ theme: mapbox.theme, resolvedTheme: mapbox.theme, setTheme: () => {} }),
}))
vi.mock('@/components/map/CrashLayer', () => ({ CrashLayer: () => null }))

const crash = {
  geometry: { type: 'Point', coordinates: [-122.3, 47.6] },
  properties: { colliRptNum: 'E123456', severity: 'Death', crashDate: '2025-10-26' },
}

let desktop: boolean
const listeners = new Set<() => void>()

const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

const resize = async (toDesktop: boolean) => {
  await act(async () => {
    desktop = toDesktop
    for (const listener of listeners) listener()
  })
  await settle()
}

const details = () => screen.queryByRole('group', { name: 'Crash details' })
const canvas = () => screen.getByLabelText('Map canvas')
const panels = () => [...screen.queryAllByRole('complementary'), ...screen.queryAllByRole('dialog')]

async function renderAtWidth(toDesktop: boolean) {
  desktop = toDesktop
  const view = renderWithFilters(<AppShell />)
  await settle()
  return view
}

async function pressMap(features: unknown[] = [crash]) {
  // A real press on the map leaves the focus on its canvas.
  if (desktop) canvas().focus()
  await act(async () => mapbox.click?.({ features }))
  await settle()
}

const click = async (element: HTMLElement) => {
  await userEvent.click(element)
  await settle()
}

const pressEscape = async () => {
  await userEvent.keyboard('{Escape}')
  await settle()
}

beforeAll(() => {
  Element.prototype.scrollTo = () => {}
})

beforeEach(() => {
  mapbox.zoom = 10.5
  mapbox.flights.length = 0
  mapbox.theme = 'light'
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return desktop
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})

afterEach(() => {
  listeners.clear()
  vi.unstubAllGlobals()
})

describe.each([
  { width: 'from 768px', toDesktop: true },
  { width: 'below 768px', toDesktop: false },
])('crash details $width', ({ toDesktop }) => {
  it('is the one panel, with the focus in it', async () => {
    await renderAtWidth(toDesktop)
    await pressMap()
    expect(panels()).toHaveLength(1)
    expect(panels()[0].getAttribute('aria-label') ?? panels()[0].textContent).toContain(
      'Crash details'
    )
    expect(screen.queryByText('About CrashMap')).toBeNull()
    expect(document.activeElement).toBe(details())
    expect(screen.getByRole('button', { name: 'Copy report number' })).toBeTruthy()
  })

  it.each(['its Close button', 'Escape'])(
    'closes with %s, leaving no panel, the map where it was and the focus on it',
    async (how) => {
      await renderAtWidth(toDesktop)
      await pressMap()
      expect(mapbox.zoom).not.toBe(10.5)

      if (how === 'Escape') await pressEscape()
      else await click(within(panels()[0]).getByRole('button', { name: 'Close' }))

      expect(details()).toBeNull()
      expect(panels()).toHaveLength(0)
      expect(mapbox.zoom).toBe(10.5)
      expect(document.activeElement).toBe(canvas())
    }
  )

  it('stays open when the color mode changes or the window crosses 768px', async () => {
    const { rerender } = await renderAtWidth(toDesktop)
    await pressMap()

    mapbox.theme = 'dark'
    rerender(<AppShell />)
    await settle()
    expect(details()).not.toBeNull()

    await resize(!toDesktop)
    expect(details()).not.toBeNull()
    expect(panels()).toHaveLength(1)
    await resize(toDesktop)
    expect(details()).not.toBeNull()
  })
})

describe('crash details beside the map', () => {
  it('replaces an open About panel', async () => {
    await renderAtWidth(true)
    expect(screen.getByRole('complementary', { name: 'About CrashMap' })).toBeTruthy()
    await pressMap()
    expect(screen.queryByRole('complementary', { name: 'About CrashMap' })).toBeNull()
    expect(screen.getByRole('complementary', { name: 'Crash details' })).toBeTruthy()
  })

  it('moves focus back to the details when another crash opens', async () => {
    await renderAtWidth(true)
    await pressMap()
    await pressMap([{ ...crash, properties: { ...crash.properties, colliRptNum: 'E999999' } }])
    expect(screen.getByText(/E999999/)).toBeTruthy()
    expect(document.activeElement).toBe(details())
  })

  it('closes with a press on the map away from any crash', async () => {
    await renderAtWidth(true)
    await pressMap()
    await pressMap([])
    expect(panels()).toHaveLength(0)
    expect(mapbox.zoom).toBe(10.5)
    expect(document.activeElement).toBe(canvas())
  })

  it('keeps About open when a press finds no crash', async () => {
    await renderAtWidth(true)
    await pressMap([])
    expect(screen.getByRole('complementary', { name: 'About CrashMap' })).toBeTruthy()
    expect(mapbox.flights).toHaveLength(0)
  })

  it('gives way to About, which keeps the focus and later hands it back', async () => {
    await renderAtWidth(true)
    await pressMap()
    const opener = screen.getByRole('button', { name: 'Open about panel' })
    await click(opener)

    const about = screen.getByRole('complementary', { name: 'About CrashMap' })
    expect(panels()).toEqual([about])
    expect(about.contains(document.activeElement)).toBe(true)
    expect(mapbox.zoom).toBe(10.5)

    await click(within(about).getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(opener)
  })

  it('leaves focus alone when Escape closes it while focus is elsewhere', async () => {
    await renderAtWidth(true)
    await pressMap()
    const elsewhere = screen.getByRole('button', { name: 'Zoom in' })
    elsewhere.focus()
    await pressEscape()
    expect(details()).toBeNull()
    expect(document.activeElement).toBe(elsewhere)
  })

  it('ignores an Escape that something on top has already handled', async () => {
    await renderAtWidth(true)
    await pressMap()
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    event.preventDefault()
    await act(async () => void document.body.dispatchEvent(event))
    expect(details()).not.toBeNull()
  })
})
