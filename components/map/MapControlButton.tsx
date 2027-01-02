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
      // Forced colors drop the fill that marks a pressed button, so use the system's selection pair.
      className={cn(
        'size-11 p-0',
        pressed
          ? 'forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:hover:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:forced-color-adjust-none forced-colors:focus-visible:outline-[CanvasText]'
          : MAP_CONTROL_SURFACE
      )}
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
    >
      {children}
    </Button>
  )
}
