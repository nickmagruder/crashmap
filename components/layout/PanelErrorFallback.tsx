'use client'

import { useId } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PanelErrorFallbackProps {
  title: string
  /** Which side of the map the panel is on. */
  side: 'left' | 'right'
  closeLabel: string
  onClose: () => void
  closeButtonRef?: React.Ref<HTMLButtonElement>
  /** What the panel must still tell the user while it's broken. */
  children?: React.ReactNode
}

/** Stands in for a desktop side panel that threw, so it can still be read and closed. */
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
      className={`hidden md:flex flex-col w-80 flex-shrink-0 bg-background h-full overflow-hidden ${
        side === 'left' ? 'border-r' : 'border-l'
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
