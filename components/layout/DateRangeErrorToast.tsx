'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { useFilterContext } from '@/context/FilterContext'

export const DATE_RANGE_ERROR_TOAST_ID = 'date-range-failed'
export const DATE_RANGE_ERROR_MESSAGE =
  "Couldn't load the dates with crash data, so the map is empty. Reload the page or choose a custom date range."

/**
 * Explains the empty map when the request for the dataset's date range failed (#342). A preset
 * can't load crashes without that range; a custom range can, and AppShell has its own warning for
 * no dates, so the toast shows only while a preset is selected. It goes away if the range loads.
 */
export function DateRangeErrorToast({ failed }: { failed: boolean }) {
  const { filterState } = useFilterContext()
  const show = failed && filterState.dataBounds === null && filterState.dateFilter.type === 'preset'

  useEffect(() => {
    if (show) {
      toast.error(DATE_RANGE_ERROR_MESSAGE, { id: DATE_RANGE_ERROR_TOAST_ID, duration: Infinity })
    } else {
      toast.dismiss(DATE_RANGE_ERROR_TOAST_ID)
    }
  }, [show])

  return null
}
