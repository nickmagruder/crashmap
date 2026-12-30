// @vitest-environment jsdom
// The popup's focus and Escape behaviour needs a DOM; the other test files run in Node.
import { act, useImperativeHandle, useState, type ReactNode, type Ref } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MapContainer } from '@/components/map/MapContainer'
import { MobileOverlay } from '@/components/overlay/MobileOverlay'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { Dialog } from 'radix-ui'

type MapClick = (event: { features?: unknown[] }) => void

const mapbox = vi.hoisted(() => ({ click: undefined as MapClick | undefined }))

// Mapbox needs WebGL, so these stand in for the two parts used here: a canvas that can take focus
// and a popup container.
vi.mock('react-map-gl/mapbox', () => {
  function FakeMap(props: { ref?: Ref<unknown>; onClick: MapClick; children: ReactNode }) {
    const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
    useImperativeHandle(props.ref, () => ({
      getContainer: () => document.body,
      resize: () => {},
      getMap: () => ({
        getCanvas: () => canvas,
        getCenter: () => ({ lng: -122.3, lat: 47.6 }),
        getZoom: () => 10,
        getBearing: () => 0,
        getPitch: () => 0,
        flyTo: () => {},
      }),
    }))
    mapbox.click = props.onClick
    return (
      <>
        <canvas ref={setCanvas} tabIndex={0} />
        {props.children}
      </>
    )
  }
  return {
    Map: FakeMap,
    default: FakeMap,
    // Mapbox removes the popup, and the focus in it, before it reports the close.
    Popup: ({ children, onClose }: { children: ReactNode; onClose: () => void }) => (
      <div className="mapboxgl-popup">
        {children}
        <button
          aria-label="Close popup"
          onClick={(event) => {
            event.currentTarget.blur()
            onClose()
          }}
        />
      </div>
    ),
  }
})
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/context/FilterContext', () => ({
  useFilterContext: () => ({ filterState: { satellite: false } }),
}))
vi.mock('@/components/map/CrashLayer', () => ({ CrashLayer: () => null }))

const crash = {
  geometry: { type: 'Point', coordinates: [-122.3, 47.6] },
  properties: { colliRptNum: 'E123456', severity: 'Death', crashDate: '2025-10-26' },
}

let root: Root
let container: HTMLElement

const details = () => document.querySelector<HTMLElement>('[aria-label="Crash details"]')
const canvas = () => document.querySelector('canvas')

async function render(ui: ReactNode) {
  await act(async () => root.render(ui))
}

async function openCrash() {
  await act(async () => mapbox.click?.({ features: [crash] }))
  // The popup is loaded on demand.
  await act(() => vi.waitFor(() => expect(details()).not.toBeNull()))
}

async function pressEscape() {
  await act(async () => {
    const target = document.activeElement ?? document.body
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    )
  })
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // Radix's select and popover use these, and jsdom has neither.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  Element.prototype.scrollIntoView = () => {}
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

describe('crash popup focus', () => {
  it('moves focus to the crash details when a crash opens', async () => {
    await render(<MapContainer />)
    await openCrash()
    expect(document.activeElement).toBe(details())
  })

  it('moves focus back to the crash details when another crash opens', async () => {
    await render(<MapContainer />)
    await openCrash()
    canvas()?.focus()
    await openCrash()
    expect(document.activeElement).toBe(details())
  })

  it('returns focus to the map canvas when it closes', async () => {
    await render(<MapContainer />)
    await openCrash()
    // Clicking the map away from a crash also closes the popup.
    await act(async () => mapbox.click?.({ features: [] }))
    expect(details()).toBeNull()
    expect(document.activeElement).toBe(canvas())
  })

  it('returns focus to the map canvas when its close button is used', async () => {
    await render(<MapContainer />)
    await openCrash()
    const close = document.querySelector<HTMLElement>('[aria-label="Close popup"]')
    close?.focus()
    await act(async () => close?.click())
    expect(details()).toBeNull()
    expect(document.activeElement).toBe(canvas())
  })

  it('leaves focus alone when it closes while focus is elsewhere', async () => {
    await render(
      <>
        <MapContainer />
        <button>Elsewhere</button>
      </>
    )
    await openCrash()
    const elsewhere = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Elsewhere'
    )
    elsewhere?.focus()
    await pressEscape()
    expect(details()).toBeNull()
    expect(document.activeElement).toBe(elsewhere)
  })
})

describe('crash popup Escape', () => {
  it('closes the popup', async () => {
    await render(<MapContainer />)
    await openCrash()
    await pressEscape()
    expect(details()).toBeNull()
  })

  // Stateful, so the layer really closes and the second Escape reaches the popup.
  function OnTop({ layer }: { layer: 'list' | 'calendar' | 'dialog' }) {
    const [open, setOpen] = useState(true)
    if (layer === 'list') {
      return (
        <Select open={open} onOpenChange={setOpen}>
          <SelectTrigger />
          <SelectContent>
            <SelectItem value="king">On top</SelectItem>
          </SelectContent>
        </Select>
      )
    }
    if (layer === 'calendar') {
      return (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger />
          <PopoverContent>On top</PopoverContent>
        </Popover>
      )
    }
    return (
      open && (
        <MobileOverlay onClose={() => setOpen(false)}>
          <Dialog.Title>On top</Dialog.Title>
        </MobileOverlay>
      )
    )
  }

  it.each(['list', 'calendar', 'dialog'] as const)(
    'closes only the %s on top, then the popup on the next press',
    async (layer) => {
      await render(<MapContainer />)
      await openCrash()
      await render(
        <>
          <MapContainer />
          <OnTop layer={layer} />
        </>
      )
      expect(document.body.textContent).toContain('On top')

      await pressEscape()
      expect(document.body.textContent).not.toContain('On top')
      expect(details()).not.toBeNull()

      await pressEscape()
      expect(details()).toBeNull()
    }
  )
})

describe('crash popup copy', () => {
  it('announces a copied report number and names the button after it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    await render(<MapContainer />)
    await openCrash()
    const status = details()?.querySelector('[role="status"]')
    expect(status?.textContent).toBe('')

    const copy = details()?.querySelector<HTMLElement>('[aria-label="Copy report number"]')
    await act(async () => copy?.click())
    expect(writeText).toHaveBeenCalledWith('E123456')
    expect(status?.textContent).toBe('Report number copied')
    expect(copy?.getAttribute('aria-label')).toBe('Report number copied')
  })
})
