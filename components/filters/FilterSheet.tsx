'use client'

import { ExportButton } from '@/components/export/ExportButton'
import { FilterControls } from '@/components/filters/FilterControls'
import { DetailPanel } from '@/components/ui/detail-panel'
import { useFilterContext } from '@/context/FilterContext'

interface FilterSheetProps {
  open: boolean
  onClose: () => void
}

/** The filters on a phone, as a sheet from the bottom. */
export function FilterSheet({ open, onClose }: FilterSheetProps) {
  const { filterState } = useFilterContext()

  // The date inputs apply on blur, and neither a tap nor Escape is sure to move focus.
  function close() {
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    onClose()
  }

  return (
    <DetailPanel label="Filters" open={open} onClose={close}>
      <div className="space-y-6">
        {/* The open sheet hides the rest of the page from screen readers, so it says the count. */}
        <p
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="text-sm text-muted-foreground"
        >
          {filterState.totalCount !== null && `${filterState.totalCount.toLocaleString()} crashes`}
        </p>
        <FilterControls />
        <ExportButton variant="full" />
      </div>
    </DetailPanel>
  )
}
