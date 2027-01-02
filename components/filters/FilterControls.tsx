'use client'

import { ModeToggle } from '@/components/filters/ModeToggle'
import { SeverityFilter } from '@/components/filters/SeverityFilter'
import { DateFilter } from '@/components/filters/DateFilter'
import { GeographicFilter } from '@/components/filters/GeographicFilter'
import { MapOptions } from '@/components/filters/MapOptions'

// The filters both panels show. A fragment, so each panel's spacing applies to them.
export function FilterControls() {
  return (
    <>
      <ModeToggle />
      <DateFilter />
      <SeverityFilter />
      <GeographicFilter />
      <MapOptions />
    </>
  )
}
