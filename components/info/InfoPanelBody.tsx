'use client'

import { useEffect, useImperativeHandle, useRef } from 'react'
import { InfoPanelContent } from './InfoPanelContent'
import { SupportPanelContent } from './SupportPanelContent'

export type InfoPanelView = 'about' | 'support'

interface InfoPanelBodyProps {
  view: InfoPanelView
  onSwitchView?: (view: InfoPanelView) => void
  ref?: React.Ref<HTMLDivElement>
}

export function InfoPanelBody({ view, onSwitchView, ref }: InfoPanelBodyProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const prevViewRef = useRef(view)
  useImperativeHandle(ref, () => bodyRef.current!, [])

  // Switching views removes the link that was just used, so move focus to the new content.
  useEffect(() => {
    if (prevViewRef.current === view) return
    prevViewRef.current = view
    const body = bodyRef.current
    body?.focus()
    // Beside the map the content scrolls; in the sheet, the sheet around it does.
    body?.scrollTo({ top: 0 })
    body?.closest('[data-slot="detail-panel"]')?.scrollTo({ top: 0 })
  }, [view])

  return (
    <div
      ref={bodyRef}
      role="group"
      aria-label={view === 'support' ? 'Support this app' : 'About this app'}
      tabIndex={-1}
      className="relative -mx-2 px-2 md:min-h-0 md:flex-1 md:overflow-y-auto focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset"
    >
      {view === 'support' ? (
        <SupportPanelContent
          onSwitchView={onSwitchView ? () => onSwitchView('about') : undefined}
        />
      ) : (
        <InfoPanelContent onSwitchView={onSwitchView ? () => onSwitchView('support') : undefined} />
      )}
    </div>
  )
}
