'use client'

import React from 'react'
import { Tag } from '@/components/ui/tag'
import type { FilterBadgeLabel } from '@/context/FilterContext'

interface SummaryBarProps {
  activeFilters?: FilterBadgeLabel[]
  /** Crash count to announce to screen readers. Leave it null while an open panel shows the count. */
  announcedCount?: number | null
  actions?: React.ReactNode
}

// Mobile: fixed strip flush against the viewport bottom, full width, minimal height.
// Desktop: floating centered pill above the bottom edge of the map area.
const barClassName =
  'fixed bottom-0 left-0 right-0 z-10 flex items-center gap-2 border-t bg-background/90 px-3 py-1.5 shadow-sm backdrop-blur-sm md:absolute md:bottom-3 md:left-1/2 md:right-auto md:w-auto md:-translate-x-1/2 md:rounded-md md:border md:px-4 md:py-1 md:shadow-md'

/** Stands in for the bar when it, or the export button in it, throws. */
export function SummaryBarErrorFallback() {
  return (
    <div className={barClassName}>
      <p role="alert" className="text-xs text-muted-foreground">
        Something went wrong in the summary bar. Refresh the page to bring it back.
      </p>
    </div>
  )
}

// Loading is shown by MapLoadingOverlay in the center of the map, not here.
export function SummaryBar({
  activeFilters = [],
  announcedCount = null,
  actions,
}: SummaryBarProps) {
  return (
    <div className={barClassName}>
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcedCount !== null && `${announcedCount.toLocaleString()} crashes`}
      </p>

      {/* empty:sr-only keeps the live region in the page without taking up a flex gap */}
      <div role="status" aria-live="polite" aria-label="Summary" className="empty:sr-only">
        {activeFilters.length > 0 && (
          <>
            <span className="sr-only">Active filters: </span>
            {/* A list, so screen readers pause between tags */}
            <ul role="list" className="flex flex-wrap gap-x-1.5 gap-y-1">
              {activeFilters.map(({ icon, text, srText }, i) => (
                // Index key: a county and city can share a name, and the list has no per-item state
                <li key={i}>
                  {/* md:w-max stops the desktop bar shrinking to one word per line when the
                      panels leave the map narrow. The cap holds the bar near its old width, so the
                      all-severities label wraps below xl */}
                  <Tag className="align-top md:w-max md:max-w-68 xl:max-w-90">
                    {icon && (
                      <span aria-hidden="true" className={text ? 'mr-1' : undefined}>
                        {icon}
                      </span>
                    )}
                    {text}
                    {srText && <span className="sr-only">{srText}</span>}
                  </Tag>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Actions (e.g. export button) — desktop only */}
      {actions && (
        <div className="hidden md:flex items-center gap-1 ml-auto">
          <div className="h-4 w-px bg-border" aria-hidden="true" />
          {actions}
        </div>
      )}
    </div>
  )
}
