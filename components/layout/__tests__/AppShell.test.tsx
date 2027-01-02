// @vitest-environment jsdom
// The page layout at both widths: which panels and overlays open, and where focus goes. The panels
// and overlays are the real ones; only the map is replaced, since jsdom can't draw it.
import { act, useEffect } from 'react'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithFilters } from '@/components/__tests__/render'
import { useFilterContext } from '@/context/FilterContext'
import { Toaster } from '@/components/app-toaster'
import { AppShell } from '@/components/layout/AppShell'

const map = vi.hoisted(() => ({
  onTiltChange: undefined as ((tilted: boolean) => void) | undefined,
}))
vi.mock('@/components/map/MapContainer', () => ({
  // The real map sets the crash count once its data loads. The button stands in for its controls.
  MapContainer: ({ onTiltChange }: { onTiltChange: (tilted: boolean) => void }) => {
    const { dispatch } = useFilterContext()
    useEffect(() => dispatch({ type: 'SET_TOTAL_COUNT', payload: 1234 }), [dispatch])
    map.onTiltChange = onTiltChange
    return <button>Map control</button>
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
  // Sonner captures the pointer on a toast, and jsdom can't.
  Element.prototype.setPointerCapture = () => {}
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

const ABOUT = 'About CrashMap'
const SUPPORT = 'Support CrashMap'
const content = (name: string) => screen.getByRole('group', { name })

/** Watches for a dialog that appears, even one that is gone again by the next check. */
function watchForDialogs() {
  let seen = false
  const observer = new MutationObserver(() => {
    if (document.querySelector('[role="dialog"]')) seen = true
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => {
    observer.disconnect()
    return seen
  }
}

describe.each([
  { opener: 'Open filters', name: 'Filters', close: 'Close' },
  { opener: 'Open about', name: ABOUT, close: 'Close' },
  { opener: 'Support this app', name: SUPPORT, close: 'Close' },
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

  it('keeps Tab inside the dialog', { timeout: 20_000 }, async () => {
    await renderAtWidth(false)
    await click(opener)

    // More presses than the dialog has controls, so that it wraps at least once.
    for (let i = 0; i < 15; i++) {
      await userEvent.tab()
      expect(dialog(name).contains(document.activeElement)).toBe(true)
    }
  })
})

const severity = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Death' })

describe('the filter sheet', () => {
  it('leaves one crash count announced while it is closed', async () => {
    const counts = () =>
      screen.getAllByRole('status').filter((el) => el.textContent === '1,234 crashes')
    await renderAtWidth(false)
    expect(counts()).toHaveLength(1)

    await click('Open filters')
    await pressEscape()
    expect(counts()).toHaveLength(1)
  })

  it('announces the crash count, once, while it is open', async () => {
    await renderAtWidth(false)
    await click('Open filters')

    const status = within(dialog('Filters'))
      .getAllByRole('status')
      .filter((el) => el.textContent === '1,234 crashes')
    expect(status).toHaveLength(1)
  })

  it('stays open when the toast is touched, and closes on a press on the overlay', async () => {
    setWidth(false)
    renderWithFilters(
      <>
        <AppShell />
        <Toaster />
      </>
    )
    await settle()
    await click('Open filters')
    for (const name of ['Death', 'Major Injury', 'Minor Injury']) {
      await userEvent.click(within(dialog('Filters')).getByRole('checkbox', { name }))
    }
    await settle()

    await userEvent.click(screen.getByText(/No severities selected/))
    await settle()
    expect(dialog('Filters')).toBeTruthy()

    await userEvent.click(document.querySelector('[data-slot="detail-panel-overlay"]')!)
    await settle()
    expect(dialogs()).toEqual([])
  })
})

describe('crossing 768px with the filters', () => {
  it('keeps every filter value both ways', async () => {
    await renderAtWidth(false)
    await click('Open filters')
    await userEvent.click(severity())
    const checked = severity().checked
    expect(checked).toBe(false)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mode' }), 'Bicyclist')
    const expectKept = () => {
      expect(severity().checked).toBe(checked)
      expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Mode' }).value).toBe(
        screen.getByRole<HTMLOptionElement>('option', { name: 'Bicyclist' }).value
      )
    }

    await resize(true)
    expectKept()

    await resize(false)
    await click('Open filters')
    expectKept()
  })

  it('moves focus from the filter bar to "Open filters" on narrowing', async () => {
    await renderAtWidth(true)
    await act(async () => severity().focus())

    await resize(false)

    expect(document.activeElement).toBe(button('Open filters'))
  })

  it.each([
    {
      how: 'a press on the map',
      leave: () => userEvent.click(document.getElementById('map-region')!),
    },
    {
      how: 'a press on something that takes no focus',
      // The bar's control was blurred, then the press landed outside it.
      leave: async () => {
        await act(async () => severity().blur())
        await userEvent.click(document.body)
      },
    },
    { how: 'moving to a map button', leave: async () => button('Map control').focus() },
    {
      how: 'moving to a map button that then loses focus',
      leave: async () => {
        button('Map control').focus()
        button('Map control').blur()
      },
    },
  ])('leaves focus alone on narrowing after $how', async ({ leave }) => {
    await renderAtWidth(true)
    await act(async () => severity().focus())
    await act(async () => {
      await leave()
    })

    await resize(false)

    expect(document.activeElement).not.toBe(button('Open filters'))
  })
})

describe('widening an open sheet', () => {
  it('closes the filters for good, and moves focus to the map', async () => {
    await renderAtWidth(false)
    await click('Open filters')

    await resize(true)
    expect(dialogs()).toEqual([])
    expect(document.activeElement).toBe(document.getElementById('map-region'))

    await resize(false)
    expect(dialogs()).toEqual([])
  })

  it.each([
    { opener: 'Open about', name: ABOUT, view: 'About this app' },
    { opener: 'Support this app', name: SUPPORT, view: 'Support this app' },
  ])('keeps "$name" open beside the map, with focus inside', async ({ opener, name, view }) => {
    await renderAtWidth(false)
    await click(opener)

    await resize(true)

    expect(dialogs()).toEqual([])
    expect(content(view)).toBeTruthy()
    expect(panel(name).contains(document.activeElement)).toBe(true)
  })
})

describe('from 768px', () => {
  it('opens the About panel and the filter bar at first, moving no focus', async () => {
    await renderAtWidth(true)

    expect(screen.getAllByRole('complementary')).toEqual([panel(ABOUT)])
    expect(dialogs()).toEqual([])
    expect(document.activeElement).toBe(document.body)
  })

  it('always shows the filter bar and announces the count once, with no "Open filters"', async () => {
    await renderAtWidth(true)
    const counts = () =>
      screen.getAllByRole('status').filter((el) => el.textContent === '1,234 crashes')
    const expectBar = () => {
      const bar = screen.getByRole('group', { name: 'Filters' })
      expect(within(bar).getByRole('combobox', { name: 'Mode' })).toBeTruthy()
      expect(within(bar).getByRole('button', { name: 'Export CSV' })).toBeTruthy()
      expect(counts()).toHaveLength(1)
      expect(screen.queryByRole('button', { name: 'Open filters' })).toBeNull()
    }

    expectBar()
    await click('Close')
    expectBar()
  })

  it('moves focus to the content of an About panel that is already open', async () => {
    await renderAtWidth(true)

    await click('Open about panel')

    expect(document.activeElement).toBe(content('About this app'))
  })

  it.each([
    { opener: 'Open about panel', name: ABOUT, view: 'About this app' },
    { opener: 'Support this app', name: SUPPORT, view: 'Support this app' },
  ])(
    '"$opener" moves focus to the content, and closing moves it back',
    async ({ opener, name, view }) => {
      await renderAtWidth(true)
      await click('Close')
      expect(screen.queryByRole('complementary', { name: ABOUT })).toBeNull()

      await click(opener)
      expect(document.activeElement).toBe(content(view))
      expect(panel(name).contains(document.activeElement)).toBe(true)

      await click('Close')
      expect(screen.queryByRole('complementary', { name })).toBeNull()
      expect(document.activeElement).toBe(button(opener))
    }
  )

  it('closes back to the button pressed last, not the one that opened the panel first', async () => {
    await renderAtWidth(true)
    await click('Close')
    await click('Support this app')
    await click('Open about panel')

    await click('Close')

    expect(document.activeElement).toBe(button('Open about panel'))
  })

  it('closing a panel that was open at first moves focus to its button', async () => {
    await renderAtWidth(true)

    await click('Close')

    expect(document.activeElement).toBe(button('Open about panel'))
  })

  it('moves focus to the new content when the view is switched', async () => {
    await renderAtWidth(true)

    await click('Support this App')
    expect(document.activeElement).toBe(content('Support this app'))
    expect(panel(SUPPORT)).toBeTruthy()

    await click('← Back to Info')
    expect(document.activeElement).toBe(content('About this app'))
    expect(panel(ABOUT)).toBeTruthy()
  })

  describe('Escape', () => {
    it('closes the About panel and moves focus to its button', async () => {
      await renderAtWidth(true)
      await act(async () => content('About this app').focus())

      await pressEscape()

      expect(screen.queryByRole('complementary', { name: ABOUT })).toBeNull()
      expect(document.activeElement).toBe(button('Open about panel'))
    })

    it('moves focus back to the button that opened the panel', async () => {
      await renderAtWidth(true)
      await click('Close')
      await click('Support this app')

      await pressEscape()

      expect(screen.queryByRole('complementary', { name: SUPPORT })).toBeNull()
      expect(document.activeElement).toBe(button('Support this app'))
    })

    it('leaves the panel open when focus is outside it', async () => {
      await renderAtWidth(true)
      await act(async () => button('Zoom in').focus())

      await pressEscape()

      expect(panel(ABOUT)).toBeTruthy()
    })

    it('leaves the panel open when something inside it has handled the key', async () => {
      await renderAtWidth(true)
      const group = content('About this app')
      group.addEventListener('keydown', (event) => event.preventDefault())
      await act(async () => group.focus())

      await pressEscape()

      expect(panel(ABOUT)).toBeTruthy()
    })
  })

  describe.each([
    { opened: 'the page', opener: null },
    { opened: 'the visitor', opener: 'Open about panel' },
  ])('narrowing with a panel that $opened opened', ({ opener }) => {
    it('shows no dialog and moves focus to "Open about"', async () => {
      await renderAtWidth(true)
      if (opener) await click(opener)
      else await act(async () => content('About this app').focus())
      const sawDialog = watchForDialogs()

      await resize(false)

      expect(sawDialog()).toBe(false)
      expect(screen.queryAllByRole('complementary', { hidden: true })).toEqual([])
      expect(document.activeElement).toBe(button('Open about'))
    })
  })

  it('shows one panel at a time: opening Support replaces About', async () => {
    await renderAtWidth(true)

    await click('Support this app')
    expect(screen.getAllByRole('complementary')).toEqual([panel(SUPPORT)])

    await click('Open about panel')
    expect(screen.getAllByRole('complementary')).toEqual([panel(ABOUT)])
  })

  it('brings a Support panel back as About after narrowing and widening', async () => {
    await renderAtWidth(true)
    await click('Support this app')

    await resize(false)
    await resize(true)

    expect(screen.getAllByRole('complementary')).toEqual([panel(ABOUT)])
  })

  it('puts the panel after the map', async () => {
    await renderAtWidth(true)

    const order = screen.getByRole('main').compareDocumentPosition(panel(ABOUT))

    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it.each([
    { about: 'closed', shown: 0 },
    { about: 'never closed', shown: 1 },
  ])(
    'after the filters on a phone, widening shows $shown panel when About was $about',
    async ({ about, shown }) => {
      await renderAtWidth(true)
      if (about === 'closed') await click('Close')
      await resize(false)
      await click('Open filters')
      await click('Close')

      await resize(true)

      expect(screen.queryAllByRole('complementary')).toHaveLength(shown)
    }
  )

  it('brings About back after it was closed and reopened, through narrowing and widening', async () => {
    await renderAtWidth(true)
    await click('Close')
    await click('Open about panel')

    await resize(false)
    await resize(true)

    expect(screen.getAllByRole('complementary')).toEqual([panel(ABOUT)])
  })

  it('keeps a closed About panel closed through narrowing and widening', async () => {
    await renderAtWidth(true)
    await click('Close')

    await resize(false)
    await resize(true)

    expect(screen.queryByRole('complementary', { name: ABOUT })).toBeNull()
  })
})

describe('info views', () => {
  // jsdom lays nothing out, so axe can't judge color contrast here.
  const violations = async (element: Element) => (await axe(element)).violations

  it.each([
    { opener: 'Open about', name: ABOUT, view: 'About this app' },
    { opener: 'Support this app', name: SUPPORT, view: 'Support this app' },
  ])('has no axe violations in the sheet: $view', async ({ opener, name, view }) => {
    await renderAtWidth(false)

    await click(opener)

    expect(screen.getByRole('group', { name: view })).toBeTruthy()
    expect(await violations(dialog(name))).toEqual([])
  })

  it.each([
    { opener: 'Open about panel', name: ABOUT, view: 'About this app' },
    { opener: 'Support this app', name: SUPPORT, view: 'Support this app' },
  ])('has no axe violations in the side panel: $view', async ({ opener, name, view }) => {
    await renderAtWidth(true)

    await click(opener)

    expect(screen.getByRole('group', { name: view })).toBeTruthy()
    expect(await violations(panel(name))).toEqual([])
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
