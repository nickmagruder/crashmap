import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MapContainer } from '@/components/map/MapContainer'

type MapProps = {
  ref: (map: unknown) => void
  onClick: (event: { features: unknown[] }) => void
  onMoveEnd: (event: { originalEvent?: { type: string }; viewState: { pitch: number } }) => void
  children: ReactNode
  mapStyle: string
}

const rendered = vi.hoisted(() => ({ props: undefined as unknown }))
const appearance = vi.hoisted(() => ({ resolvedTheme: 'light', satellite: false }))
vi.mock('react-map-gl/mapbox', () => ({
  default: (props: unknown) => {
    rendered.props = props
    return null
  },
}))
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: appearance.resolvedTheme }),
}))
vi.mock('@/context/FilterContext', () => ({
  useFilterContext: () => ({ filterState: { satellite: appearance.satellite } }),
}))
vi.mock('@/components/map/CrashLayer', () => ({ CrashLayer: () => null }))

type View = { center: [number, number]; zoom: number; bearing: number; pitch: number }

const start: View = { center: [-122.336, 47.6062], zoom: 10.5, bearing: 0, pitch: 0 }
const panned: View = { center: [-122.4, 47.7], zoom: 13, bearing: 0, pitch: 45 }
const crash = {
  geometry: { type: 'Point', coordinates: [-122.3, 47.6] },
  properties: { colliRptNum: 'E123456' },
}

let view: View
let containerResized: () => void
const onTiltChange = vi.fn()

const props = () => rendered.props as MapProps

// Like Mapbox with a still map: a resize ends with `moveend`, carrying the data the caller passed in.
const moveEnd = (eventData = {}) =>
  props().onMoveEnd({ ...eventData, viewState: { pitch: view.pitch } })
const resize = moveEnd
const flyTo = (target: Partial<View>) => {
  view = { ...view, ...target }
}

function openCrash() {
  props().onClick({ features: [crash] })
  vi.runAllTimers()
}

function closeCrash() {
  props().onClick({ features: [] })
  vi.runAllTimers()
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { innerWidth: 1280 })
  vi.stubGlobal('document', { activeElement: null, body: {} })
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
  onTiltChange.mockClear()
  appearance.resolvedTheme = 'light'
  appearance.satellite = false
  renderToStaticMarkup(<MapContainer onTiltChange={onTiltChange} />)
  const map = {
    getCenter: () => ({ lng: view.center[0], lat: view.center[1] }),
    getZoom: () => view.zoom,
    getBearing: () => view.bearing,
    getPitch: () => view.pitch,
    flyTo,
  }
  // Server rendering doesn't attach refs.
  props().ref({ getMap: () => map, getContainer: () => ({}), resize })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('closing a crash', () => {
  it('returns to the view from before it opened', () => {
    openCrash()
    expect(view).not.toMatchObject(start)
    closeCrash()
    expect(view).toMatchObject(start)
  })

  it('still returns there after a panel resizes the map', () => {
    openCrash()
    containerResized()
    vi.runAllTimers()
    closeCrash()
    expect(view).toMatchObject(start)
  })

  // Mapbox resizes itself for these and passes the browser's event along.
  it.each(['resize', 'orientationchange'])('still returns there after a window %s', (type) => {
    openCrash()
    resize({ originalEvent: { type } })
    closeCrash()
    expect(view).toMatchObject(start)
  })

  it.each([
    ['by hand', { originalEvent: { type: 'mouseup' } }],
    ['with the map buttons', {}],
  ])('stays where the map was moved %s, even after a resize', (_, event) => {
    openCrash()
    view = panned
    moveEnd(event)
    containerResized()
    vi.runAllTimers()
    closeCrash()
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

  it('includes the flights to a crash and back', () => {
    // The flight has only just started, so its `moveend` is one `handleMoveEnd` ignores.
    props().onClick({ features: [crash] })
    moveEnd()
    expect(onTiltChange).toHaveBeenLastCalledWith(true)
    vi.runAllTimers()

    props().onClick({ features: [] })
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
  ])('in %s mode with satellite %s is %s', (resolvedTheme, satellite, style) => {
    appearance.resolvedTheme = resolvedTheme
    appearance.satellite = satellite

    renderToStaticMarkup(<MapContainer />)

    expect(props().mapStyle).toBe(style)
  })
})
