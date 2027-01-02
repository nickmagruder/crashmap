'use client'

import { useFilterContext, type SeverityBucket } from '@/context/FilterContext'
import { severityMarks } from '@/lib/crashColors'
import { useBasemap } from '@/lib/useBasemap'

/** Dot diameters in pixels, growing with severity. */
const SIZE: Record<SeverityBucket, number> = {
  None: 10,
  'Minor Injury': 11,
  'Major Injury': 12,
  Death: 14,
}

/** A `#rrggbb` color at `alpha`, so that a dot's fill can be translucent and its outline opaque. */
function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r} ${g} ${b} / ${Math.round(alpha * 100)}%)`
}

/** The dot for a severity level. Decorative: put the level's name beside it. */
export function SeverityDot({ bucket }: { bucket: SeverityBucket }) {
  const { filterState } = useFilterContext()
  const { fill, opacity } = severityMarks(useBasemap(), filterState.accessibleColors)

  return (
    <span
      data-severity={bucket}
      // Forced colors would blank the fill that tells the levels apart, so keep it, with an outline
      // in the system's text color.
      className="shrink-0 rounded-full forced-colors:border-[CanvasText]! forced-colors:forced-color-adjust-none"
      style={{
        width: SIZE[bucket],
        height: SIZE[bucket],
        backgroundColor: withAlpha(fill[bucket], opacity[bucket]),
        // The page's text color, not the map's outline: white would vanish on a light panel.
        border: '1px solid var(--foreground)',
      }}
      aria-hidden="true"
    />
  )
}
