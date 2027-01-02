'use client'

import type { ReactNode } from 'react'
import { ModeFilter } from '@/components/filters/ModeFilter'
import { SeverityFilter } from '@/components/filters/SeverityFilter'
import { DateFilter } from '@/components/filters/DateFilter'
import { GeographicFilter } from '@/components/filters/GeographicFilter'
import { MapOptions } from '@/components/filters/MapOptions'

// A filter's width in the bar. The sheet gets no wrapper, so its spacing reaches the filter itself.
function BarItem({
  inBar,
  className,
  children,
}: {
  inBar: boolean
  className: string
  children: ReactNode
}) {
  return inBar ? <div className={className}>{children}</div> : children
}

// The filters the bar and the sheet show. A fragment, so each one's layout applies to them. The
// widths let the bar fit the first four on one row at the narrowest desktop width.
export function FilterControls({ inBar = false }: { inBar?: boolean }) {
  return (
    <>
      <BarItem inBar={inBar} className="w-28">
        <ModeFilter />
      </BarItem>
      <BarItem inBar={inBar} className="w-44">
        <DateFilter />
      </BarItem>
      <BarItem inBar={inBar} className="w-48">
        <SeverityFilter />
      </BarItem>
      <BarItem inBar={inBar} className="w-40">
        <GeographicFilter />
      </BarItem>
      <MapOptions inline={inBar} />
    </>
  )
}
