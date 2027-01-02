'use client'

import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { MobileOverlay } from '@/components/overlay/MobileOverlay'
import { Button } from '@/components/ui/button'
import { InfoPanelBody, type InfoPanelView } from './InfoPanelBody'

interface InfoOverlayProps {
  onClose: () => void
  view?: InfoPanelView
  onSwitchView?: (view: InfoPanelView) => void
}

export function InfoOverlay({ onClose, view = 'info', onSwitchView }: InfoOverlayProps) {
  return (
    <MobileOverlay onClose={onClose}>
      <div className="flex items-center justify-between border-b px-4 py-3">
        <Dialog.Title className="text-base font-semibold">
          <span aria-hidden="true">💥</span>CrashMap
        </Dialog.Title>
        <Button variant="ghost" className="size-11 p-0" onClick={onClose} aria-label="Close">
          <X className="size-4" suppressHydrationWarning />
        </Button>
      </div>

      <InfoPanelBody view={view} onSwitchView={onSwitchView} />
    </MobileOverlay>
  )
}
