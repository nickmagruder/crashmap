'use client'

import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { InfoPanelBody, type InfoPanelView } from './InfoPanelBody'

interface InfoSidePanelProps {
  onClose: () => void
  closeButtonRef?: React.Ref<HTMLButtonElement>
  view?: InfoPanelView
  onSwitchView?: (view: InfoPanelView) => void
}

export function InfoSidePanel({
  onClose,
  closeButtonRef,
  view = 'info',
  onSwitchView,
}: InfoSidePanelProps) {
  return (
    <aside
      aria-labelledby="info-panel-title"
      className="hidden md:flex flex-col w-80 flex-shrink-0 border-r bg-background h-full overflow-hidden"
    >
      <div className="flex items-center gap-1 border-b px-4 py-3">
        <h2 id="info-panel-title" className="text-base font-semibold flex-1">
          <span aria-hidden="true">💥</span>CrashMap
        </h2>
        <Button
          ref={closeButtonRef}
          variant="ghost"
          className="size-11 p-0"
          onClick={onClose}
          aria-label="Close"
        >
          <X className="size-4" suppressHydrationWarning />
        </Button>
      </div>
      <InfoPanelBody view={view} onSwitchView={onSwitchView} />
    </aside>
  )
}
