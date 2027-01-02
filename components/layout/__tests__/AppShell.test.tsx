// @vitest-environment jsdom
// The page layout at both widths: which panels and overlays open, and where focus goes. The panels
// and overlays are the real ones; only the map is replaced, since jsdom can't draw it.
import { act } from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { AppShell } from '@/components/layout/AppShell'

const map = vi.hoisted(() => ({
  onTiltChange: undefined as ((tilted: boolean) => void) | undefined,
}))
vi.mock('@/components/map/MapContainer', () => ({
  MapContainer: ({ onTiltChange }: { onTiltChange: (tilted: boolean) => void }) => {
    map.onTiltChange = onTiltChange
    return <p>Map</p>
  },
}))

let desktop: boolean
const listeners = new Set<() => void>()
let breakpointStyles: HTMLStyleElement

// jsdom doesn't load Tailwind, so apply the two classes that hide one width's buttons. Without
// this there are two "Open filters" buttons, where a browser shows one.
const setWidth = (toDesktop: boolean) => {
  desktop = toDesktop
  breakpointStyles.textContent = toDesktop
    ? '.md\\:hidden { display: none }'
    : '.hidden { display: none }'
}

/** Lets on-demand code load and deferred focus moves run, so "nothing happened" means something. */
const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

const resize = async (toDesktop: boolean) => {
  await act(async () => {
    setWidth(toDesktop)
    for (const listener of listeners) listener()
  })
  await settle()
}

const button = (name: string) => screen.getByRole('button', { name })
const click = async (name: string) => {
  await userEvent.click(button(name))
  await settle()
}
const pressEscape = async () => {
  await userEvent.keyboard('{Escape}')
  await settle()
}

const panel = (name: string) => screen.getByRole('complementary', { name })
const dialog = (name: string) => screen.getByRole('dialog', { name })
const dialogs = () => screen.queryAllByRole('dialog', { hidden: true })

async function renderAtWidth(toDesktop: boolean) {
  setWidth(toDesktop)
  renderWithFilters(<AppShell />)
  await settle()
}

beforeAll(() => {
  // The info panel scrolls to the top when it switches views, and jsdom has no scrollTo.
  Element.prototype.scrollTo = () => {}
})

beforeEach(() => {
  breakpointStyles = document.head.appendChild(document.createElement('style'))
  // jsdom has no matchMedia.
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return desktop
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }))
})

afterEach(() => {
  breakpointStyles.remove()
  listeners.clear()
  vi.unstubAllGlobals()
})

describe.each([
  { opener: 'Open filters', name: 'Filters', close: 'Close filters' },
  { opener: 'Open about', name: 'CrashMap', close: 'Close' },
  { opener: 'Support this app', name: 'CrashMap', close: 'Close' },
])('below 768px, "$opener"', ({ opener, name, close }) => {
  it('opens a dialog that Escape closes, returning focus to the button', async () => {
    await renderAtWidth(false)
    expect(dialogs()).toEqual([])
    const openButton = button(opener)

    await click(opener)
    expect(dialogs()).toEqual([dialog(name)])
    expect(dialog(name).contains(document.activeElement)).toBe(true)

    await pressEscape()
    expect(dialogs()).toEqual([])
    expect(document.activeElement).toBe(openButton)
  })

  it('returns focus to the button when the close button is used', async () => {
    await renderAtWidth(false)
    const openButton = button(opener)

    await click(opener)
    await click(close)

    expect(dialogs()).toEqual([])
    expect(document.activeElement).toBe(openButton)
  })

  it('closes for good on widening, and moves focus to the map', async () => {
    await renderAtWidth(false)
    await click(opener)

    await resize(true)
    expect(dialogs()).toEqual([])
    expect(document.activeElement).toBe(document.getElementById('map-region'))

    await resize(false)
    expect(dialogs()).toEqual([])
  })
})

describe('from 768px', () => {
  it('opens the About and filter panels at first, moving no focus', async () => {
    await renderAtWidth(true)

    expect(screen.getAllByRole('complementary')).toEqual([panel('CrashMap'), panel('Filters')])
    expect(dialogs()).toEqual([])
    expect(document.activeElement).toBe(document.body)
  })

  it.each([
    { opener: 'Open about panel', close: 'Close' },
    { opener: 'Open filters', close: 'Close filters' },
  ])('"$opener" moves focus into a panel that is already open', async ({ opener, close }) => {
    await renderAtWidth(true)

    await click(opener)

    expect(document.activeElement).toBe(button(close))
  })

  it.each([
    { opener: 'Open about panel', name: 'CrashMap', close: 'Close', view: 'About this app' },
    { opener: 'Support this app', name: 'CrashMap', close: 'Close', view: 'Support this app' },
    { opener: 'Open filters', name: 'Filters', close: 'Close filters', view: null },
  ])(
    '"$opener" moves focus into its panel, and closing moves it back',
    async ({ opener, name, close, view }) => {
      await renderAtWidth(true)
      await click(close)
      expect(screen.queryByRole('complementary', { name })).toBeNull()

      await click(opener)
      expect(document.activeElement).toBe(button(close))
      expect(panel(name).contains(document.activeElement)).toBe(true)
      if (view) expect(screen.getByRole('group', { name: view })).toBeTruthy()

      await click(close)
      expect(screen.queryByRole('complementary', { name })).toBeNull()
      expect(document.activeElement).toBe(button(opener))
    }
  )

  it.each([
    { close: 'Close', opener: 'Open about panel' },
    { close: 'Close filters', opener: 'Open filters' },
  ])(
    'closing a panel that was open at first moves focus to "$opener"',
    async ({ close, opener }) => {
      await renderAtWidth(true)

      await click(close)

      expect(document.activeElement).toBe(button(opener))
    }
  )

  it('opens no dialog when the window narrows', async () => {
    await renderAtWidth(true)

    await resize(false)

    expect(dialogs()).toEqual([])
    expect(screen.queryAllByRole('complementary', { hidden: true })).toEqual([])
  })
})

describe('info views', () => {
  // jsdom lays nothing out, so axe can't judge color contrast here.
  const violations = async (element: Element) => (await axe(element)).violations

  it.each([
    { opener: 'Open about', view: 'About this app' },
    { opener: 'Support this app', view: 'Support this app' },
  ])('has no axe violations in the overlay: $view', async ({ opener, view }) => {
    await renderAtWidth(false)

    await click(opener)

    expect(screen.getByRole('group', { name: view })).toBeTruthy()
    expect(await violations(dialog('CrashMap'))).toEqual([])
  })

  it.each([
    { opener: 'Open about panel', view: 'About this app' },
    { opener: 'Support this app', view: 'Support this app' },
  ])('has no axe violations in the side panel: $view', async ({ opener, view }) => {
    await renderAtWidth(true)

    await click(opener)

    expect(screen.getByRole('group', { name: view })).toBeTruthy()
    expect(await violations(panel('CrashMap'))).toEqual([])
  })
})

describe('the tilt button', () => {
  it('reports the tilt the map reports', async () => {
    await renderAtWidth(true)
    expect(button('Tilt map').getAttribute('aria-pressed')).toBe('false')

    act(() => map.onTiltChange?.(true))
    expect(button('Tilt map').getAttribute('aria-pressed')).toBe('true')

    act(() => map.onTiltChange?.(false))
    expect(button('Tilt map').getAttribute('aria-pressed')).toBe('false')
  })
})

describe.each([true, false])('the accessible colors button (desktop: %s)', (wide) => {
  it('keeps its name and reports whether it is on', async () => {
    await renderAtWidth(wide)
    expect(button('Accessible colors').getAttribute('aria-pressed')).toBe('false')

    await click('Accessible colors')
    expect(button('Accessible colors').getAttribute('aria-pressed')).toBe('true')

    await click('Accessible colors')
    expect(button('Accessible colors').getAttribute('aria-pressed')).toBe('false')
  })
})
