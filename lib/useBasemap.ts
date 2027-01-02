'use client'

import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { useFilterContext } from '@/context/FilterContext'
import type { Basemap } from '@/lib/crashColors'

const subscribeNothing = () => () => {}

/**
 * What the map is drawn on, from the color mode and the satellite setting. It reports `light`, not
 * `dark`, during server rendering and hydration, then updates: the server can't know the saved
 * mode, and React keeps the server's attributes when they differ.
 */
export function useBasemap(): Basemap {
  const { resolvedTheme } = useTheme()
  const { filterState } = useFilterContext()
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  )

  if (filterState.satellite) return 'satellite'
  return hydrated && resolvedTheme === 'dark' ? 'dark' : 'light'
}
