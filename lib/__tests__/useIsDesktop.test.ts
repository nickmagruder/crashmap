import { describe, it, expect, vi, afterEach } from 'vitest'
import { DESKTOP_MEDIA_QUERY } from '../useIsDesktop'

describe('DESKTOP_MEDIA_QUERY', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('matches the Tailwind md breakpoint of 768px', () => {
    expect(DESKTOP_MEDIA_QUERY).toBe('(min-width: 768px)')
  })

  it('evaluates via matchMedia when window is present', () => {
    const matchMedia = vi.fn().mockReturnValue({ matches: true })
    vi.stubGlobal('window', { matchMedia })

    expect(window.matchMedia(DESKTOP_MEDIA_QUERY).matches).toBe(true)
    expect(matchMedia).toHaveBeenCalledWith('(min-width: 768px)')
  })
})
