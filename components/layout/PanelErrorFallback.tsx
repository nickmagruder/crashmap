'use client'

import { useId } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PanelErrorFallbackProps {
  title: string
  /** Which side of the map the panel is on, or `bottom` for a sheet that has no side panel. */
  side: 'left' | 'right' | 'bottom'
  closeLabel: string
  onClose: () => void
  closeButtonRef?: React.Ref<HTMLButtonElement>
  /** What the panel must still tell the user while it's broken. */
  children?: React.ReactNode
}

/**
 * Stands in for a panel that threw, so it can still be read and closed. The left one is a sheet on
 * narrow screens, as the panel it stands in for is; the right one is only shown beside the map, and
 * the bottom one only on narrow screens.
 */
export function PanelErrorFallback({
  title,
  side,
  closeLabel,
  onClose,
  closeButtonRef,
  children,
}: PanelErrorFallbackProps) {
  const titleId = useId()
  return (
    <aside
      aria-labelledby={titleId}
      className={`flex-col bg-background overflow-hidden md:h-full md:w-80 md:flex-shrink-0 ${
        {
          left: 'flex fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] border-t md:static md:z-auto md:max-h-none md:border-t-0 md:border-r',
          right: 'hidden md:flex border-l',
          bottom: 'flex fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] border-t md:hidden',
        }[side]
      }`}
    >
      <div className="flex items-center gap-1 border-b px-4 py-3">
        <h2 id={titleId} className="text-base font-semibold flex-1">
          {title}
        </h2>
        <Button
          ref={closeButtonRef}
          variant="ghost"
          className="size-11 p-0"
          onClick={onClose}
          aria-label={closeLabel}
        >
          <X className="size-4" suppressHydrationWarning />
        </Button>
      </div>
      <div className="space-y-2 px-4 py-4 text-sm text-muted-foreground">
        {children}
        <p role="alert">
          Something went wrong in this panel. Close it and open it again, or refresh the page.
        </p>
      </div>
    </aside>
  )
}
