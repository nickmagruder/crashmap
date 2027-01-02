import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A wrapping row of filter fields. */
function FilterBar({ label, className, ...props }: ComponentProps<'div'> & { label: string }) {
  return (
    <div
      data-slot="filter-bar"
      role="group"
      aria-label={label}
      className={cn(
        'flex min-w-0 flex-wrap items-end gap-3 border-y border-border py-3',
        className
      )}
      {...props}
    />
  )
}

export { FilterBar }
