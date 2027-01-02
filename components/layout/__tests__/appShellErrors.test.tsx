// @vitest-environment jsdom
// Error boundaries only work in a client render, so this needs a DOM; most test files run in Node.
import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import * as Sentry from '@sentry/nextjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '@/components/layout/AppShell'
import { FilterProvider, useFilterContext } from '@/context/FilterContext'

type Part = 'map' | 'info panel' | 'filter sheet' | 'filter bar' | 'summary bar' | 'crash details'

const failure = vi.hoisted(() => ({
  part: null as string | null,
  throwIf(part: string) {
    if (failure.part === part) throw new Error(`${part} broke`)
  },
}))

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))
vi.mock('@apollo/client/react', () => ({ useQuery: () => ({ data: undefined }) }))
vi.mock('@/components/map/MapContainer', () => ({
  // The real map sets the crash count once its data loads.
  MapContainer: ({ onSelectCrash }: { onSelectCrash: (crash: object) => void }) => {
    failure.throwIf('map')
    const { dispatch } = useFilterContext()
    useEffect(() => dispatch({ type: 'SET_TOTAL_COUNT', payload: 1234 }), [dispatch])
    return (
      <>
        <p>Map</p>
        <button aria-label="Press a crash" onClick={() => onSelectCrash({})} />
      </>
    )
  },
}))
vi.mock('@/components/map/CrashPanel', () => ({
  CrashPanel: ({ onClose }: { onClose: () => void }) => {
    failure.throwIf('crash details')
    return (
      <aside aria-label="Working crash details">
        <button onClick={onClose} aria-label="Close" />
      </aside>
    )
  },
}))

vi.mock('@/components/info/InfoPanel', () => ({
  InfoPanel: ({ open, onClose }: { open: boolean; onClose: () => void }) => {
    failure.throwIf('info panel')
    return (
      open && (
        <aside aria-label="Working info panel">
          <button onClick={onClose} aria-label="Close" />
        </aside>
      )
    )
  },
}))
vi.mock('@/components/filters/FilterSheet', () => ({
  FilterSheet: ({ onClose }: { onClose: () => void }) => {
    failure.throwIf('filter sheet')
    return (
      <div role="dialog" aria-label="Working filter sheet">
        <button onClick={onClose} aria-label="Close" />
      </div>
    )
  },
}))
vi.mock('@/components/filters/FiltersBar', () => ({
  FiltersBar: () => {
    failure.throwIf('filter bar')
    return <div aria-label="Working filter bar" />
  },
}))
vi.mock('@/components/summary/SummaryBar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/summary/SummaryBar')>()),
  SummaryBar: (props: { announcedCount: number | null }) => {
    failure.throwIf('summary bar')
    return (
      <div aria-label="Working summary bar">
        <p role="status">{props.announcedCount !== null && 'Count in the summary bar'}</p>
      </div>
    )
  },
}))

let root: Root
let desktop: boolean
let container: HTMLElement

const byLabel = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`)
const alerts = () => [...document.querySelectorAll('[role="alert"]')].map((el) => el.textContent)

/** The panel a heading names, found the way a screen reader does: through `aria-labelledby`. */
const panelNamed = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('aside[aria-labelledby]')].find((panel) => {
    const heading = document.getElementById(panel.getAttribute('aria-labelledby') ?? '')
    return heading?.textContent === name
  })

const click = (el: HTMLElement | null | undefined) =>
  act(async () => {
    expect(el).toBeTruthy()
    el?.focus()
    el?.click()
  })

async function renderWithBroken(part: Part | null) {
  failure.part = part
  await act(async () =>
    root.render(
      <FilterProvider>
        <AppShell />
      </FilterProvider>
    )
  )
  // The panels load on demand.
  await act(() => vi.dynamicImportSettled())
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // Desktop width unless a test says otherwise; jsdom has no matchMedia.
  desktop = true
  vi.stubGlobal('matchMedia', () => ({
    matches: desktop,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  // React and the boundary both log a caught error.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.mocked(Sentry.captureException).mockClear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('AppShell when a part throws', () => {
  const working = {
    'info panel': 'Working info panel',
    'filter bar': 'Working filter bar',
    'summary bar': 'Working summary bar',
  }

  it('shows every part and no error when nothing throws', async () => {
    await renderWithBroken(null)
    expect(container.textContent).toContain('Map')
    for (const label of Object.values(working)) expect(byLabel(label)).not.toBeNull()
    expect(alerts()).toEqual([])
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  it.each([
    ['info panel', 'info panel'],
    ['filter bar', 'filter bar'],
    ['summary bar', 'summary bar'],
  ] as const)('contains an error in the %s and reports it', async (broken, lost) => {
    await renderWithBroken(broken)
    expect(container.textContent).toContain('Map')
    for (const [part, label] of Object.entries(working)) {
      expect(byLabel(label) !== null, label).toBe(part !== lost)
    }
    expect(alerts()).toHaveLength(1)
    expect(alerts()[0]).not.toBe('')
    expect(Sentry.captureException).toHaveBeenCalledOnce()
    expect(Sentry.captureException).toHaveBeenCalledWith(
      expect.objectContaining({ message: `${broken} broke` })
    )
  })
})

describe('map fallback', () => {
  it('is an alert with a button that reloads the page', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    await renderWithBroken('map')
    const alert = document.querySelector('[role="alert"]')
    expect(alert?.textContent).toContain('Map failed to load.')
    const button = alert?.querySelector('button')
    expect(button?.textContent).toBe('Refresh')
    await click(button)
    expect(reload).toHaveBeenCalledOnce()
  })
})

describe('the filter bar fallback', () => {
  const announced = () =>
    [...document.querySelectorAll('[role="status"]')].map((el) => el.textContent).filter(Boolean)
  const fallback = () => document.querySelector('[role="group"][aria-label="Filters"]')

  it('keeps the name, explains itself, has no close button and announces the count', async () => {
    await renderWithBroken('filter bar')
    expect(fallback()?.querySelector('[role="alert"]')?.textContent).toContain(
      'Something went wrong'
    )
    expect(fallback()?.querySelector('button')).toBeNull()
    expect(announced()).toEqual(['1,234 crashes'])
    expect(document.activeElement).toBe(document.body)
  })
})

describe.each([
  {
    part: 'info panel',
    name: 'About CrashMap',
    close: 'Close',
    open: 'Open about panel',
    working: 'Working info panel',
  },
] as const)('$part fallback', ({ part, name, close, open, working }) => {
  const closeButton = () =>
    panelNamed(name)?.querySelector<HTMLElement>(`button[aria-label="${close}"]`)

  it('is a named panel that explains itself and closes, returning focus', async () => {
    await renderWithBroken(part)
    expect(panelNamed(name)?.querySelector('[role="alert"]')?.textContent).toContain(
      'Something went wrong'
    )
    // Opened by the page rather than the user, so it mustn't take focus.
    expect(document.activeElement).toBe(document.body)

    await click(closeButton())
    expect(panelNamed(name)).toBeUndefined()
    expect(document.activeElement).toBe(byLabel(open))
  })

  it('takes focus when the user opens the panel and it fails', async () => {
    await renderWithBroken(part)
    await click(closeButton())
    await click(byLabel(open))
    expect(closeButton()).toBeTruthy()
    expect(document.activeElement).toBe(closeButton())
  })

  it('tries the panel again when it is reopened', async () => {
    await renderWithBroken(part)
    await click(closeButton())
    failure.part = null
    await click(byLabel(open))
    expect(byLabel(working)).not.toBeNull()
    expect(alerts()).toEqual([])
  })
})

describe('info panel fallback below 768px', () => {
  const fallback = () => panelNamed('About CrashMap')

  it('appears only when opened, takes focus, and closes back to its button', async () => {
    desktop = false
    await renderWithBroken('info panel')
    expect(fallback()).toBeUndefined()

    await click(byLabel('Open about'))
    // Not hidden at this width, unlike a panel that only exists beside the map.
    expect(fallback()?.classList.contains('hidden')).toBe(false)
    const close = fallback()?.querySelector<HTMLElement>('button[aria-label="Close"]')
    expect(document.activeElement).toBe(close)

    await click(close)
    expect(fallback()).toBeUndefined()
    expect(document.activeElement).toBe(byLabel('Open about'))
  })
})

describe('filter sheet fallback below 768px', () => {
  const fallback = () => panelNamed('Filters')
  const openButton = () => byLabel('Open filters')

  it('shows with the crash count, takes focus, closes back to its button and retries', async () => {
    desktop = false
    await renderWithBroken('filter sheet')
    expect(fallback()).toBeUndefined()

    await click(openButton())
    await act(() => vi.dynamicImportSettled())
    expect(fallback()?.classList.contains('hidden')).toBe(false)
    expect(fallback()?.textContent).toContain('1,234 crashes')
    const close = fallback()?.querySelector<HTMLElement>('button[aria-label="Close"]')
    expect(document.activeElement).toBe(close)

    await click(close)
    expect(fallback()).toBeUndefined()
    expect(document.activeElement).toBe(openButton())

    failure.part = null
    await click(openButton())
    expect(byLabel('Working filter sheet')).not.toBeNull()
  })
})

describe.each([
  { width: 'from 768px', toDesktop: true },
  { width: 'below 768px', toDesktop: false },
])('crash details fallback $width', ({ toDesktop }) => {
  const fallback = () => panelNamed('Crash details')

  it('explains itself, takes focus, closes, reports and retries', async () => {
    desktop = toDesktop
    await renderWithBroken('crash details')
    await click(byLabel('Press a crash'))

    expect(fallback()?.querySelector('[role="alert"]')?.textContent).toContain(
      'Something went wrong'
    )
    expect(Sentry.captureException).toHaveBeenCalledOnce()
    const close = fallback()?.querySelector<HTMLElement>('button[aria-label="Close"]')
    expect(document.activeElement).toBe(close)

    await click(close)
    expect(fallback()).toBeUndefined()
    expect(document.body.textContent).toContain('Map')

    failure.part = null
    await click(byLabel('Press a crash'))
    expect(byLabel('Working crash details')).not.toBeNull()
  })

  it('tries again when another dot is pressed', async () => {
    desktop = toDesktop
    await renderWithBroken('crash details')
    await click(byLabel('Press a crash'))
    failure.part = null
    await click(byLabel('Press a crash'))
    expect(fallback()).toBeUndefined()
    expect(byLabel('Working crash details')).not.toBeNull()
  })

  it('reports once when the panel throws for another dot', async () => {
    desktop = toDesktop
    await renderWithBroken(null)
    await click(byLabel('Press a crash'))
    failure.part = 'crash details'
    await click(byLabel('Press a crash'))
    expect(fallback()).toBeDefined()
    expect(Sentry.captureException).toHaveBeenCalledOnce()
  })

  it('closes on Escape', async () => {
    desktop = toDesktop
    await renderWithBroken('crash details')
    await click(byLabel('Press a crash'))
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(fallback()).toBeUndefined()
  })
})

describe('one panel at a time below 768px', () => {
  beforeEach(async () => {
    desktop = false
    await renderWithBroken('filter sheet')
    await click(byLabel('Open filters'))
    await act(() => vi.dynamicImportSettled())
  })

  it('opening About closes the filters', async () => {
    failure.part = null
    await click(byLabel('Open about'))
    await act(() => vi.dynamicImportSettled())

    expect(panelNamed('Filters')).toBeUndefined()
    expect(byLabel('Working info panel')).not.toBeNull()
  })

  it('leaves focus in About when About fails too', async () => {
    failure.part = 'info panel'
    await click(byLabel('Open about'))
    await act(() => vi.dynamicImportSettled())

    const close = panelNamed('About CrashMap')?.querySelector('button[aria-label="Close"]')
    expect(document.activeElement).toBe(close)
  })
})
