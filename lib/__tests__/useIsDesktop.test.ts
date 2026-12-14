import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  DESKTOP_MEDIA_QUERY,
  getDesktopSnapshot,
  subscribeDesktopMediaQuery,
  useIsDesktop,
} from '../useIsDesktop'

function Probe() {
  return createElement('span', null, useIsDesktop() ? 'desktop' : 'mobile')
}

describe('useIsDesktop', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns false during SSR so mobile avoids mounting desktop panels', () => {
    expect(renderToStaticMarkup(createElement(Probe))).toBe('<span>mobile</span>')
  })

  it('reads current viewport match from matchMedia in getDesktopSnapshot', () => {
    const matchMedia = vi.fn().mockReturnValue({ matches: true })
    vi.stubGlobal('window', { matchMedia })

    expect(getDesktopSnapshot()).toBe(true)
    expect(matchMedia).toHaveBeenCalledWith(DESKTOP_MEDIA_QUERY)
  })

  it('subscribes to change events and removes the listener on cleanup', () => {
    const addEventListener = vi.fn()
    const removeEventListener = vi.fn()
    const matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener,
      removeEventListener,
    })
    vi.stubGlobal('window', { matchMedia })

    const onChange = vi.fn()
    const unsubscribe = subscribeDesktopMediaQuery(onChange)

    expect(matchMedia).toHaveBeenCalledWith('(min-width: 768px)')
    expect(addEventListener).toHaveBeenCalledWith('change', onChange)

    unsubscribe()
    expect(removeEventListener).toHaveBeenCalledWith('change', onChange)
  })
})
