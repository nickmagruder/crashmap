import { describe, expect, it } from 'vitest'
import { filterReducer, initialState, toCrashFilter } from '@/context/FilterContext'
import { decodeFilterParams } from '@/lib/filterUrlState'

const viewport = { minLat: 47.5, minLng: -122.4, maxLat: 47.7, maxLng: -122.2 }

describe('filterReducer viewport', () => {
  it('stores the visible area, which then limits the crash filter in map mode', () => {
    const mapMode = filterReducer(initialState, { type: 'SET_UPDATE_WITH_MOVEMENT', payload: true })
    expect(toCrashFilter(mapMode)).not.toHaveProperty('bbox')

    const next = filterReducer(mapMode, { type: 'SET_VIEWPORT', payload: viewport })
    expect(next).toStrictEqual({ ...mapMode, viewport })
    expect(toCrashFilter(next).bbox).toStrictEqual(viewport)
  })

  it('keeps the visible area when the filters load from the URL', () => {
    const payload = decodeFilterParams(new URLSearchParams('movement=1'))
    const next = filterReducer({ ...initialState, viewport }, { type: 'INIT_FROM_URL', payload })
    expect(next.updateWithMovement).toBe(true)
    expect(next.viewport).toStrictEqual(viewport)
  })
})
