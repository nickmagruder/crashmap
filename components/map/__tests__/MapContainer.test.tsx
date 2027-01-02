// @vitest-environment jsdom
// Flights are effects, so this needs a renderer that runs them.
import { act, useImperativeHandle, useState, type Ref } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SelectedCrash } from '@/components/map/CrashDetails'
import { MapContainer } from '@/components/map/MapContainer'
import * as Sentry from '@sentry/nextjs'
import { ErrorBoundary } from '@/components/ErrorBoundary'

type MapProps = {
  onClick: (event: { features: unknown[] }) => void
  onMoveEnd: (event: { originalEvent?: { type: string }; viewState: { pitch: number } }) => void
  mapStyle: string
  onError: (event: { target: unknown; error: Error }) => void
}

type View = { center: [number, number]; zoom: number; bearing: number; pitch: number }

const start: View = { center: [-122.336, 47.6062], zoom: 10.5, bearing: 0, pitch: 0 }
const panned: View = { center: [-122.4, 47.7], zoom: 13, bearing: 0, pitch: 45 }
const crash = {
  geometry: { type: 'Point', coordinates: [-122.3, 47.6] },
  properties: { colliRptNum: 'E123456' },
}

const rendered = vi.hoisted(() => ({ props: undefined as unknown, map: undefined as unknown }))
const appearance = vi.hoisted(() => ({ resolvedTheme: 'light', satellite: false }))
vi.mock('react-map-gl/mapbox', () => ({
  default: function FakeMap(props: { ref?: Ref<unknown> }) {
    rendered.props = props
    useImperativeHandle(props.ref, () => rendered.map)
    return null
  },
}))
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: appearance.resolvedTheme }),
}))
vi.mock('@/context/FilterContext', () => ({
  useFilterContext: () => ({ filterState: { satellite: appearance.satellite } }),
}))
vi.mock('@/components/map/CrashLayer', () => ({ CrashLayer: () => null }))

let view: View
let containerResized: () => void
let desktop: boolean
let root: Root
let container: HTMLElement
const listeners = new Set<() => void>()
const calls: string[] = []
const flyTo = vi.fn((target: Partial<View>) => {
  calls.push('flyTo')
  view = { ...view, ...target }
})
const onTiltChange = vi.fn()

const props = () => rendered.props as MapProps

// Like Mapbox with a still map: a resize ends with `moveend`, carrying the data the caller passed in.
const moveEnd = (eventData = {}) =>
  props().onMoveEnd({ ...eventData, viewState: { pitch: view.pitch } })

/** Holds the selection, as the page does. */
function Page() {
  const [crash, setCrash] = useState<SelectedCrash | null>(null)
  return <MapContainer selectedCrash={crash} onSelectCrash={setCrash} onTiltChange={onTiltChange} />
}

const render = () => act(async () => root.render(<Page />))
const press = (features: unknown[]) => act(async () => props().onClick({ features }))
const runTimers = () => act(async () => void vi.runAllTimers())

async function openCrash() {
  await press([crash])
  await runTimers()
}

async function closeCrash() {
  await press([])
  await runTimers()
}

beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('innerHeight', 800)
  desktop = true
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
      constructor(callback: () => void) {
        containerResized = callback
      }
      observe() {}
      disconnect() {}
    }
  )

  view = start
  calls.length = 0
  flyTo.mockClear()
  onTiltChange.mockClear()
  appearance.resolvedTheme = 'light'
  appearance.satellite = false
  const map = {
    getCenter: () => ({ lng: view.center[0], lat: view.center[1] }),
    getZoom: () => view.zoom,
    getBearing: () => view.bearing,
    getPitch: () => view.pitch,
    flyTo,
  }
  rendered.map = {
    getMap: () => map,
    getContainer: () => ({}),
    resize: (eventData: object) => {
      calls.push('resize')
      moveEnd(eventData)
    },
  }
  container = document.createElement('div')
  root = createRoot(container)
  await render()
})

afterEach(async () => {
  await act(async () => root.unmount())
  listeners.clear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('flying to a crash', () => {
  it('resizes the map for the panel before it flies, there and back', async () => {
    await openCrash()
    await closeCrash()
    expect(calls).toEqual(['resize', 'flyTo', 'resize', 'flyTo'])
  })

  it.each([
    [true, 0],
    [false, 400],
  ])('on a desktop width of %s leaves %s px below the crash', async (wide, bottom) => {
    desktop = wide
    await act(async () => listeners.forEach((listener) => listener()))
    await openCrash()
    expect(flyTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ padding: { top: 0, bottom, left: 0, right: 0 } })
    )
  })
})

describe('closing a crash', () => {
  it('returns to the view from before it opened', async () => {
    await openCrash()
    expect(view).not.toMatchObject(start)
    await closeCrash()
    expect(view).toMatchObject(start)
  })

  it('still returns there after a panel resizes the map', async () => {
    await openCrash()
    containerResized()
    await runTimers()
    await closeCrash()
    expect(view).toMatchObject(start)
  })

  // Mapbox resizes itself for these and passes the browser's event along.
  it.each(['resize', 'orientationchange'])(
    'still returns there after a window %s',
    async (type) => {
      await openCrash()
      moveEnd({ originalEvent: { type } })
      await closeCrash()
      expect(view).toMatchObject(start)
    }
  )

  it.each([
    ['by hand', { originalEvent: { type: 'mouseup' } }],
    ['with the map buttons', {}],
  ])('stays where the map was moved %s, even after a resize', async (_, event) => {
    await openCrash()
    view = panned
    moveEnd(event)
    containerResized()
    await runTimers()
    await closeCrash()
    expect(view).toMatchObject(panned)
  })
})

describe('reporting the tilt', () => {
  it.each([
    [45, true],
    [0, false],
  ])('after a move that ends at pitch %s is %s', (pitch, tilted) => {
    view = { ...start, pitch }
    moveEnd()
    expect(onTiltChange).toHaveBeenLastCalledWith(tilted)
  })

  it('includes the flights to a crash and back', async () => {
    // The flight has only just started, so its `moveend` is one `handleMoveEnd` ignores.
    await press([crash])
    await act(async () => void vi.advanceTimersByTime(0))
    moveEnd()
    expect(onTiltChange).toHaveBeenLastCalledWith(true)
    await runTimers()

    await press([])
    await act(async () => void vi.advanceTimersByTime(0))
    moveEnd()
    expect(onTiltChange).toHaveBeenLastCalledWith(false)
  })
})

describe('basemap', () => {
  it.each([
    ['light', false, 'mapbox://styles/mapbox/light-v11'],
    ['dark', false, 'mapbox://styles/mapbox/dark-v11'],
    ['light', true, 'mapbox://styles/mapbox/satellite-streets-v12'],
    ['dark', true, 'mapbox://styles/mapbox/satellite-streets-v12'],
  ])('in %s mode with satellite %s is %s', async (resolvedTheme, satellite, style) => {
    appearance.resolvedTheme = resolvedTheme
    appearance.satellite = satellite

    await render()

    expect(props().mapStyle).toBe(style)
  })
})

describe('map errors', () => {
  const renderInBoundary = () =>
    act(async () =>
      root.render(
        <ErrorBoundary fallback={<p>Map failed to load.</p>}>
          <MapContainer selectedCrash={null} onSelectCrash={() => {}} />
        </ErrorBoundary>
      )
    )
  const mapError = (target: unknown) =>
    act(async () => props().onError({ target, error: new Error('no map') }))

  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await renderInBoundary()
  })

  it('replaces the map when it could not be created, and reports it', async () => {
    await mapError(null)
    expect(container.textContent).toBe('Map failed to load.')
    expect(Sentry.captureException).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'no map' })
    )
  })

  it('keeps a map that exists, such as after a failed tile request', async () => {
    await mapError({})
    expect(container.textContent).toBe('')
    expect(Sentry.captureException).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalledWith(expect.objectContaining({ message: 'no map' }))
  })
})
