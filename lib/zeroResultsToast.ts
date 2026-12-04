import { toast } from 'sonner'

export const ZERO_RESULTS_TOAST_ID = 'no-crashes-match'
export const ZERO_RESULTS_MESSAGE = 'No crashes match your filters. Try adjusting your filters.'

export type ZeroResultsInput = {
  /** A crash query is in flight. */
  loading: boolean
  /** The last query failed. */
  hasError: boolean
  /**
   * The query is skipped (no dates, no severities, or preset bounds not loaded yet).
   * The no-dates and no-severity toasts already explain an empty map there.
   */
  skipped: boolean
  /**
   * "Update search as map moves" is on, so the visible map area filters the
   * query. An empty result then means an empty viewport, not mismatched filters,
   * and "adjust your filters" would be the wrong advice, so the toast stays hidden.
   */
  followsMap: boolean
  /** `totalCount` from the last completed query, or null before the first result. */
  totalCount: number | null
}

/**
 * What to do with the zero-results toast (#255). It shows only for a successful
 * empty result. While a query loads it stays as it is, so changing filters
 * doesn't make it flicker; any other state dismisses it.
 */
export function zeroResultsToastAction({
  loading,
  hasError,
  skipped,
  followsMap,
  totalCount,
}: ZeroResultsInput): 'show' | 'dismiss' | 'keep' {
  if (skipped || hasError || followsMap) return 'dismiss'
  if (loading) return 'keep'
  return totalCount === 0 ? 'show' : 'dismiss'
}

export function applyZeroResultsToast(input: ZeroResultsInput): void {
  const action = zeroResultsToastAction(input)
  if (action === 'show') {
    toast.warning(ZERO_RESULTS_MESSAGE, { id: ZERO_RESULTS_TOAST_ID, duration: Infinity })
  } else if (action === 'dismiss') {
    toast.dismiss(ZERO_RESULTS_TOAST_ID)
  }
}
