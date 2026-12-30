'use client'

import { useCallback, useRef } from 'react'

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
