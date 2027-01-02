import type { MouseEvent, ReactNode, Ref } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Solid, because the ghost button is see-through and the map is behind it. */
export const MAP_CONTROL_SURFACE = 'bg-card'

/** A square icon button floating over the map. Give `pressed` only to a button that toggles. */
export function MapControlButton({
  ref,
  label,
  pressed,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement>
  label: string
  pressed?: boolean
  onClick(event: MouseEvent<HTMLButtonElement>): void
  children: ReactNode
}) {
  return (
    <Button
      ref={ref}
      variant={pressed ? 'primary' : 'ghost'}
      className={cn('size-11 p-0', !pressed && MAP_CONTROL_SURFACE)}
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
    >
      {children}
    </Button>
  )
}
