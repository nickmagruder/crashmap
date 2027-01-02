'use client'

import { Dialog } from 'radix-ui'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// The same value as Tailwind's `md`, so the script and the classes agree at any font size.
const WIDE = '(min-width: 48rem)'

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/**
 * Beside the content from the `md` breakpoint; a modal sheet from the bottom
 * below it, which slides in and closes on a press on its overlay. Crossing the breakpoint while open remounts the
 * children and keeps focus in the panel.
 * `className` applies to both layouts.
 */
function DetailPanel({
  label,
  open,
  onClose,
  children,
  className,
}: {
  label: string
  open: boolean
  onClose(): void
  children: ReactNode
  className?: string
}) {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => true
  )

  // No trigger element is passed in, so remember what had focus and give it back.
  useLayoutEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    return () => {
      // Leave focus alone if the person has already moved it somewhere else.
      if (document.activeElement === document.body) opener?.focus()
    }
  }, [open])

  // Widening the window removes the sheet and whatever had focus in it. This is not
  // a layout effect: the sheet's own focus trap has to be gone first.
  const closeButton = useRef<HTMLButtonElement>(null)
  const wasSheet = useRef(false)
  useEffect(() => {
    if (open && wide && wasSheet.current && document.activeElement === document.body)
      closeButton.current?.focus()
    wasSheet.current = open && !wide
  }, [open, wide])

  const overlay = useRef<HTMLDivElement>(null)

  if (!open) return null

  const close = (
    <Button ref={closeButton} variant="ghost" onClick={onClose}>
      Close
    </Button>
  )

  if (wide) {
    return (
      <aside
        data-slot="detail-panel"
        aria-label={label}
        className={cn(
          'hidden min-w-0 rounded-lg border border-border bg-card p-4 wrap-anywhere md:block',
          className
        )}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="min-w-0 text-lg font-semibold">{label}</h2>
          {close}
        </div>
        {children}
      </aside>
    )
  }

  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          ref={overlay}
          data-slot="detail-panel-overlay"
          className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-slow ease-out motion-reduce:transition-none starting:opacity-0"
        />
        <Dialog.Content
          data-slot="detail-panel"
          aria-modal="true" // Radix hides the rest of the page but leaves this off.
          aria-describedby={undefined}
          // A toast is outside the sheet too, and touching it must not close the sheet.
          onInteractOutside={(event) => {
            if (event.target !== overlay.current) event.preventDefault()
          }}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-lg border-t border-border bg-popover p-4 wrap-anywhere text-popover-foreground transition-transform duration-slow ease-out motion-reduce:transition-none starting:translate-y-full',
            className
          )}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <Dialog.Title className="min-w-0 text-lg font-semibold">{label}</Dialog.Title>
            {close}
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export { DetailPanel }
