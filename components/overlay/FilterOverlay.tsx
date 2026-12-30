'use client'

import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { ModeToggle } from '@/components/filters/ModeToggle'
import { SeverityFilter } from '@/components/filters/SeverityFilter'
import { DateFilter } from '@/components/filters/DateFilter'
import { GeographicFilter } from '@/components/filters/GeographicFilter'
import { ExportButton } from '@/components/export/ExportButton'
import { MobileOverlay } from '@/components/overlay/MobileOverlay'
import { useFilterContext } from '@/context/FilterContext'

interface FilterOverlayProps {
  onClose: () => void
}

export function FilterOverlay({ onClose }: FilterOverlayProps) {
  const { filterState } = useFilterContext()

  return (
    <MobileOverlay onClose={onClose}>
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <Dialog.Title className="text-base font-semibold">Filters</Dialog.Title>
          <p
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="text-xs text-muted-foreground"
          >
            {filterState.totalCount !== null &&
              `${filterState.totalCount.toLocaleString()} crashes`}
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close filters">
          <X className="size-4" suppressHydrationWarning />
        </Button>
      </div>

      <div className="relative flex-1 space-y-6 overflow-y-auto px-4 py-4">
        <ModeToggle />
        <DateFilter />
        <SeverityFilter />
        <GeographicFilter />
      </div>

      <div className="border-t px-4 py-3">
        <ExportButton variant="full" />
      </div>
    </MobileOverlay>
  )
}
