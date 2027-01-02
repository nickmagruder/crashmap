// @vitest-environment jsdom
// Focus only moves in a client render, so this needs a DOM; most test files run in Node.
import { act } from 'react'
import { createPortal } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '@/components/layout/AppShell'
import { FilterProvider } from '@/context/FilterContext'

vi.mock('@apollo/client/react', () => ({ useQuery: () => ({ data: undefined }) }))
vi.mock('@/components/map/MapContainer', () => ({ MapContainer: () => <p>Map</p> }))
vi.mock('@/components/info/InfoPanel', () => ({
  InfoPanel: ({ open }: { open: boolean }) =>
    open && (
      <aside>
        <button aria-label="Info control" />
      </aside>
    ),
}))
vi.mock('@/components/sidebar/Sidebar', () => ({
  Sidebar: () => (
    <aside>
      <button aria-label="Filter control" />
      {/* Stands in for a popover or select list, which render outside the panel's DOM. */}
      {createPortal(<button aria-label="Popover control" />, document.body)}
    </aside>
  ),
}))
vi.mock('@/components/summary/SummaryBar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/summary/SummaryBar')>()),
  SummaryBar: () => null,
}))

let root: Root
let container: HTMLElement
let desktop: boolean
const listeners = new Set<() => void>()

const byLabel = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`)
const focus = (label: string) =>
  act(async () => {
    const el = byLabel(label)
    expect(el).toBeTruthy()
    el?.focus()
  })
const resize = (toDesktop: boolean) =>
  act(async () => {
    desktop = toDesktop
    for (const listener of listeners) listener()
  })

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  desktop = true
  // jsdom has no matchMedia.
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return desktop
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () =>
    root.render(
      <FilterProvider>
        <AppShell />
      </FilterProvider>
    )
  )
  // The panels load on demand.
  await act(() => vi.dynamicImportSettled())
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  listeners.clear()
  vi.unstubAllGlobals()
})

describe('AppShell focus when the window narrows', () => {
  it('moves focus from the removed About panel to "Open about"', async () => {
    await focus('Info control')
    await resize(false)
    expect(byLabel('Info control')).toBeNull()
    expect(document.activeElement).toBe(byLabel('Open about'))
  })

  it.each(['Filter control', 'Popover control'])(
    'moves focus from the removed panel to the map (%s)',
    async (control) => {
      await focus(control)
      await resize(false)
      expect(byLabel(control)).toBeNull()
      expect(document.activeElement?.id).toBe('map-region')
    }
  )

  it('still moves focus if the control blurs after the width changed', async () => {
    await focus('Filter control')
    await act(async () => {
      desktop = false
      byLabel('Filter control')?.blur()
    })
    await resize(false)
    expect(document.activeElement?.id).toBe('map-region')
  })

  it('still moves focus after a switch to another window and back', async () => {
    await focus('Filter control')
    // Leaving the window fires a blur, but the control stays the focused element.
    await act(async () => {
      byLabel('Filter control')?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    await resize(false)
    expect(document.activeElement?.id).toBe('map-region')
  })

  it('leaves focus alone when it had moved out of the panel', async () => {
    await focus('Filter control')
    await focus('Zoom in')
    await resize(false)
    expect(document.activeElement).toBe(byLabel('Zoom in'))
  })

  it('does not take focus when nothing was focused', async () => {
    await resize(false)
    expect(document.activeElement).toBe(document.body)
    await resize(true)
    expect(document.activeElement).toBe(document.body)
  })
})
