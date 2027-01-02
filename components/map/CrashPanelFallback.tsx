'use client'

import { useCallback, useEffect } from 'react'
import { PanelErrorFallback } from '@/components/layout/PanelErrorFallback'

/** Stands in for crash details that threw. Focus and Escape work as they do on the panel. */
export function CrashPanelFallback({ onClose }: { onClose: () => void }) {
  const focusOnAttach = useCallback((node: HTMLButtonElement | null) => node?.focus(), [])

  // It's no sheet at either width, so nothing else handles Escape for it.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Already handled when a select or calendar closed on the same key press.
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <PanelErrorFallback
      title="Crash details"
      side="right"
      closeLabel="Close"
      closeButtonRef={focusOnAttach}
      onClose={onClose}
    />
  )
}
