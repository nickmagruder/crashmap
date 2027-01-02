'use client'

import { useCallback, useEffect, useRef, type RefObject, type FocusEvent } from 'react'
import { getDesktopSnapshot } from '@/lib/useIsDesktop'

/**
 * Keyboard focus for a panel that opens beside the map: opening moves focus to its close button,
 * and closing returns focus to the button that opened it.
 */
export function usePanelFocus() {
  const openerRef = useRef<HTMLElement | null>(null)
  const defaultOpenerRef = useRef<HTMLButtonElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const focusOnMountRef = useRef(false)

  // A callback ref, because the panel's code loads lazily and can mount well after the click.
  const attachCloseButton = useCallback((node: HTMLButtonElement | null) => {
    closeButtonRef.current = node
    // False for a panel that was open when the page loaded: that mustn't take focus.
    if (node && focusOnMountRef.current) {
      focusOnMountRef.current = false
      node.focus()
    }
  }, [])

  const focusPanel = useCallback((opener: HTMLElement) => {
    openerRef.current = opener
    if (closeButtonRef.current) closeButtonRef.current.focus()
    else focusOnMountRef.current = true
  }, [])

  const restoreFocus = useCallback(() => {
    focusOnMountRef.current = false
    const opener = openerRef.current ?? defaultOpenerRef.current
    opener?.focus()
  }, [])

  return { attachCloseButton, defaultOpenerRef, focusPanel, restoreFocus }
}

/**
 * Crossing the desktop breakpoint removes controls: narrowing removes the desktop panels, and
 * widening (`removedAt: 'desktop'`) the "Open filters" button. Focus that was in one moves to
 * `fallbackRef` instead of dropping to `<body>`. Spread the returned handlers around each;
 * React also delivers them for its portals, such as popovers.
 */
export function useFocusOnPanelRemoval(
  isDesktop: boolean,
  fallbackRef: RefObject<HTMLElement | null>,
  removedAt: 'desktop' | 'narrow' = 'narrow'
) {
  const removedAtDesktop = removedAt === 'desktop'
  const focusInPanelRef = useRef(false)

  useEffect(() => {
    if (isDesktop !== removedAtDesktop) return
    // A control can disappear from a panel without a blur, so check that focus was really lost.
    if (focusInPanelRef.current && document.activeElement === document.body) {
      fallbackRef.current?.focus()
    }
    focusInPanelRef.current = false
  }, [isDesktop, removedAtDesktop, fallbackRef])

  const onFocus = useCallback(() => {
    focusInPanelRef.current = true
  }, [])
  const onBlur = useCallback(
    (event: FocusEvent) => {
      // Switching windows blurs a control that keeps focus, and some browsers blur one as soon as
      // CSS hides it, before the panel is removed.
      if (document.activeElement === event.target || getDesktopSnapshot() === removedAtDesktop) {
        return
      }
      focusInPanelRef.current = false
    },
    [removedAtDesktop]
  )

  return { onFocus, onBlur }
}
