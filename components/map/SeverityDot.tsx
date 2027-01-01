'use client'

import { useFilterContext, type SeverityBucket } from '@/context/FilterContext'
import { SEVERITY_OPACITY, severityColors } from '@/lib/crashColors'

/** Dot diameters in pixels, growing with severity. */
const SIZE: Record<SeverityBucket, number> = {
  None: 10,
  'Minor Injury': 11,
  'Major Injury': 12,
  Death: 14,
}

/** The dot for a severity level. Decorative: put the level's name beside it. */
export function SeverityDot({ bucket }: { bucket: SeverityBucket }) {
  const { filterState } = useFilterContext()

  return (
    <span
      data-severity={bucket}
      className="shrink-0 rounded-full"
      style={{
        width: SIZE[bucket],
        height: SIZE[bucket],
        backgroundColor: severityColors(filterState.accessibleColors)[bucket],
        opacity: SEVERITY_OPACITY[bucket],
      }}
      aria-hidden="true"
      suppressHydrationWarning
    />
  )
}
