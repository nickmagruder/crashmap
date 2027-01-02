'use client'

import { Download, Loader2 } from 'lucide-react'
import { useLazyQuery } from '@apollo/client/react'
import { Button } from '@/components/ui/button'
import { useFilterContext, toCrashFilter, skipsCrashQuery } from '@/context/FilterContext'
import { GET_CRASHES_EXPORT, type GetCrashesExportQuery } from '@/lib/graphql/queries'
import { generateCsv, downloadCsv } from '@/lib/csv-export'
import type { FilterState } from '@/context/FilterContext'

function buildFilename(filterState: FilterState): string {
  const parts: string[] = ['crashmap']

  // With "Update search as map moves" on, the export covers the visible area instead (#331)
  if (!filterState.updateWithMovement) {
    for (const place of [filterState.state, filterState.county, filterState.city]) {
      if (place) parts.push(place.toLowerCase().replace(/\s+/g, '-'))
    }
  }

  if (filterState.dateFilter.type === 'year') {
    parts.push(String(filterState.dateFilter.year))
  } else if (filterState.dateFilter.type === 'range') {
    parts.push(filterState.dateFilter.startDate.slice(0, 10))
    parts.push(filterState.dateFilter.endDate.slice(0, 10))
  }

  parts.push(new Date().toISOString().slice(0, 10))
  return parts.join('-') + '.csv'
}

interface ExportButtonProps {
  variant?: 'icon' | 'full'
}

export function ExportButton({ variant = 'icon' }: ExportButtonProps) {
  const { filterState } = useFilterContext()
  const [fetchCrashes, { loading }] = useLazyQuery<GetCrashesExportQuery>(GET_CRASHES_EXPORT, {
    fetchPolicy: 'no-cache',
  })
  // Until the map reports its visible area, an export wouldn't be limited to it (#331)
  const areaUnknown = filterState.updateWithMovement && filterState.viewport === null
  // When the map loads no crashes, there's nothing to export either (#208, #338)
  // Not while exporting: a disabled button drops keyboard focus, so it's aria-disabled then
  const disabled = !loading && (areaUnknown || skipsCrashQuery(filterState))

  async function handleExport() {
    if (loading) return
    const { data } = await fetchCrashes({
      variables: { filter: toCrashFilter(filterState), limit: 40000 },
    })
    if (!data) return

    const csv = generateCsv(data.crashes.items)
    downloadCsv(csv, buildFilename(filterState))
  }

  if (variant === 'full') {
    return (
      <Button
        variant="ghost"
        onClick={handleExport}
        disabled={disabled}
        aria-disabled={loading || undefined}
        className="w-full"
      >
        {loading ? (
          <Loader2 className="size-4 motion-safe:animate-spin" suppressHydrationWarning />
        ) : (
          <Download className="size-4" suppressHydrationWarning />
        )}
        {loading ? 'Exporting…' : 'Export CSV'}
      </Button>
    )
  }

  return (
    <Button
      variant="ghost"
      className="size-11 p-0"
      onClick={handleExport}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-label="Export CSV"
      title="Export CSV"
    >
      {loading ? (
        <Loader2 className="size-3 motion-safe:animate-spin" suppressHydrationWarning />
      ) : (
        <Download className="size-3" suppressHydrationWarning />
      )}
    </Button>
  )
}
