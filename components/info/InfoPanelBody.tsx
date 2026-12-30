'use client'

import { useEffect, useRef } from 'react'
import { InfoPanelContent } from './InfoPanelContent'
import { SupportPanelContent } from './SupportPanelContent'

export type InfoPanelView = 'info' | 'support'

interface InfoPanelBodyProps {
  view: InfoPanelView
  onSwitchView?: (view: InfoPanelView) => void
}

export function InfoPanelBody({ view, onSwitchView }: InfoPanelBodyProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const prevViewRef = useRef(view)

  // Switching views removes the link that was just used, so move focus to the new content.
  useEffect(() => {
    if (prevViewRef.current === view) return
    prevViewRef.current = view
    bodyRef.current?.focus()
    bodyRef.current?.scrollTo({ top: 0 })
  }, [view])

  return (
    <div
      ref={bodyRef}
      role="group"
      aria-label={view === 'support' ? 'Support this app' : 'About this app'}
      tabIndex={-1}
      className="relative flex-1 overflow-y-auto px-4 py-4 outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset"
    >
      {view === 'support' ? (
        <SupportPanelContent onSwitchView={onSwitchView ? () => onSwitchView('info') : undefined} />
      ) : (
        <InfoPanelContent onSwitchView={onSwitchView ? () => onSwitchView('support') : undefined} />
      )}
    </div>
  )
}
