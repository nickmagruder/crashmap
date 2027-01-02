import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function Tag({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="tag"
      className={cn(
        'inline-block max-w-full rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-xs wrap-break-word text-foreground',
        className
      )}
      {...props}
    />
  )
}

export { Tag }
