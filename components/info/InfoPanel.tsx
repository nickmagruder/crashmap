'use client'

import { useEffect, useRef, type KeyboardEvent } from 'react'
import { DetailPanel } from '@/components/ui/detail-panel'
import { useIsDesktop } from '@/lib/useIsDesktop'
import { InfoPanelBody, type InfoPanelView } from './InfoPanelBody'

export type { InfoPanelView }

interface InfoPanelProps {
  view: InfoPanelView
  open: boolean
  onClose: () => void
  onSwitchView?: (view: InfoPanelView) => void
  /** Goes up each time the visitor opens the panel, which is when it takes focus beside the map. */
  focusRequest?: number
}

// Beside the map the panel is a full-height column whose content scrolls under the title.
const PANEL_CLASS =
  'md:flex md:h-full md:w-80 md:shrink-0 md:flex-col md:overflow-hidden md:rounded-none md:border-0 md:border-l'

export function InfoPanel({ view, open, onClose, onSwitchView, focusRequest = 0 }: InfoPanelProps) {
  const isDesktop = useIsDesktop()
  const bodyRef = useRef<HTMLDivElement>(null)
  const handledRequestRef = useRef(0)

  // The sheet takes focus by itself; the column doesn't. This is not a layout effect, so that
  // DetailPanel notes the button that opened it before focus leaves that button.
  useEffect(() => {
    if (!open || focusRequest === handledRequestRef.current) return
    handledRequestRef.current = focusRequest
    if (isDesktop) bodyRef.current?.focus()
  }, [focusRequest, open, isDesktop])

  // The sheet closes on Escape by itself; the column doesn't.
  const onKeyDown = (event: KeyboardEvent) => {
    if (isDesktop && event.key === 'Escape' && !event.defaultPrevented) onClose()
  }

  return (
    <div className="contents" onKeyDown={onKeyDown}>
      <DetailPanel
        label={view === 'support' ? 'Support CrashMap' : 'About CrashMap'}
        open={open}
        onClose={onClose}
        className={PANEL_CLASS}
      >
        <InfoPanelBody ref={bodyRef} view={view} onSwitchView={onSwitchView} />
      </DetailPanel>
    </div>
  )
}
