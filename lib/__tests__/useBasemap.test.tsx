// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBasemap } from '@/lib/useBasemap'

const appearance = vi.hoisted(() => ({
  resolvedTheme: undefined as string | undefined,
  satellite: false,
}))
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: appearance.resolvedTheme }),
}))
vi.mock('@/context/FilterContext', () => ({
  useFilterContext: () => ({ filterState: { satellite: appearance.satellite } }),
}))

afterEach(cleanup)

describe('useBasemap', () => {
  it.each([
    { resolvedTheme: undefined, satellite: false, basemap: 'light' },
    { resolvedTheme: 'light', satellite: false, basemap: 'light' },
    { resolvedTheme: 'dark', satellite: false, basemap: 'dark' },
    { resolvedTheme: 'light', satellite: true, basemap: 'satellite' },
    { resolvedTheme: 'dark', satellite: true, basemap: 'satellite' },
  ])(
    'is $basemap in $resolvedTheme mode with satellite $satellite',
    ({ resolvedTheme, satellite, basemap }) => {
      Object.assign(appearance, { resolvedTheme, satellite })
      expect(renderHook(useBasemap).result.current).toBe(basemap)
    }
  )

  // The server can't know the saved color mode, and hydration keeps the server's attributes.
  it('is light in server markup even when the saved mode is dark', () => {
    Object.assign(appearance, { resolvedTheme: 'dark', satellite: false })
    function Probe() {
      return useBasemap()
    }
    expect(renderToStaticMarkup(<Probe />)).toBe('light')
  })
})
