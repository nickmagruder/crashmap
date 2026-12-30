'use client'

import { Dialog } from 'radix-ui'

interface MobileOverlayProps {
  onClose: () => void
  children: React.ReactNode
}

/**
 * Full-screen modal for mobile. Radix keeps focus inside, closes on Escape (after any open select or
 * calendar inside it) and hides the page behind it. Give it a `Dialog.Title` for its name. The caller
 * returns focus when it closes, since the button that opened it isn't a `Dialog.Trigger`.
 */
export function MobileOverlay({ onClose, children }: MobileOverlayProps) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content
        className="fixed inset-0 z-20 flex flex-col bg-background outline-none md:hidden"
        aria-modal="true"
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => e.preventDefault()}
        // Only toasts can be "outside" a full-screen overlay, and touching one shouldn't close it.
        onInteractOutside={(e) => e.preventDefault()}
      >
        {children}
      </Dialog.Content>
    </Dialog.Root>
  )
}
