'use client'

import { useSyncExternalStore } from 'react'

/** Tailwind `md` breakpoint used to distinguish desktop side-panels from mobile overlays. */
export const DESKTOP_MEDIA_QUERY = '(min-width: 768px)'

export function subscribeDesktopMediaQuery(callback: () => void): () => void {
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

export function getDesktopSnapshot(): boolean {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches
}

function getServerSnapshot(): boolean {
  return false
}

/**
 * Returns `true` when the viewport matches `(min-width: 768px)`.
 * Returns `false` during SSR so mobile first load avoids mounting desktop-only panels.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeDesktopMediaQuery, getDesktopSnapshot, getServerSnapshot)
}
