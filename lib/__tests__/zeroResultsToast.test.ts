import { beforeEach, describe, expect, it, vi } from 'vitest'

const { warning, dismiss } = vi.hoisted(() => ({ warning: vi.fn(), dismiss: vi.fn() }))
vi.mock('sonner', () => ({ toast: { warning, dismiss } }))

import {
  applyZeroResultsToast,
  zeroResultsToastAction,
  ZERO_RESULTS_MESSAGE,
  ZERO_RESULTS_TOAST_ID,
  type ZeroResultsInput,
} from '@/lib/zeroResultsToast'

const settled: ZeroResultsInput = {
  loading: false,
  hasError: false,
  skipped: false,
  followsMap: false,
  totalCount: 0,
}

describe('zeroResultsToastAction', () => {
  it('shows for a successful empty result', () => {
    expect(zeroResultsToastAction(settled)).toBe('show')
  })

  it('dismisses once a query returns one or more crashes', () => {
    expect(zeroResultsToastAction({ ...settled, totalCount: 1 })).toBe('dismiss')
    expect(zeroResultsToastAction({ ...settled, totalCount: 3067 })).toBe('dismiss')
  })

  it('leaves the toast as it is while a query loads, so it neither appears nor flickers', () => {
    expect(zeroResultsToastAction({ ...settled, loading: true })).toBe('keep')
    expect(zeroResultsToastAction({ ...settled, loading: true, totalCount: null })).toBe('keep')
  })

  it('dismisses on an error, which is not an empty result', () => {
    expect(zeroResultsToastAction({ ...settled, hasError: true })).toBe('dismiss')
    expect(zeroResultsToastAction({ ...settled, hasError: true, loading: true })).toBe('dismiss')
  })

  it('defers to the no-dates and no-severity toasts when the query is skipped', () => {
    expect(zeroResultsToastAction({ ...settled, skipped: true })).toBe('dismiss')
    expect(zeroResultsToastAction({ ...settled, skipped: true, loading: true })).toBe('dismiss')
  })

  it('stays hidden when the map area is the filter ("Update search as map moves")', () => {
    expect(zeroResultsToastAction({ ...settled, followsMap: true })).toBe('dismiss')
    expect(zeroResultsToastAction({ ...settled, followsMap: true, loading: true })).toBe('dismiss')
  })

  it('does nothing visible before the first result', () => {
    expect(zeroResultsToastAction({ ...settled, totalCount: null })).toBe('dismiss')
  })
})

describe('applyZeroResultsToast', () => {
  beforeEach(() => {
    warning.mockClear()
    dismiss.mockClear()
  })

  it('shows one persistent warning with a fixed id, so repeats replace it instead of stacking', () => {
    applyZeroResultsToast(settled)
    applyZeroResultsToast(settled)
    expect(warning).toHaveBeenCalledTimes(2)
    for (const call of warning.mock.calls) {
      expect(call).toEqual([
        ZERO_RESULTS_MESSAGE,
        { id: ZERO_RESULTS_TOAST_ID, duration: Infinity },
      ])
    }
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('uses the generic wording from the issue', () => {
    expect(ZERO_RESULTS_MESSAGE).toBe('No crashes match your filters. Try adjusting your filters.')
  })

  it('dismisses by id when results return', () => {
    applyZeroResultsToast({ ...settled, totalCount: 12 })
    expect(dismiss).toHaveBeenCalledWith(ZERO_RESULTS_TOAST_ID)
    expect(warning).not.toHaveBeenCalled()
  })

  it('makes no call while loading', () => {
    applyZeroResultsToast({ ...settled, loading: true })
    expect(warning).not.toHaveBeenCalled()
    expect(dismiss).not.toHaveBeenCalled()
  })
})
