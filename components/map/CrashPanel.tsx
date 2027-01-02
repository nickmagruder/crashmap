'use client'

import { useEffect, useRef } from 'react'
import { CrashDetails, type SelectedCrash } from '@/components/map/CrashDetails'
import { DetailPanel } from '@/components/ui/detail-panel'
import { useIsDesktop } from '@/lib/useIsDesktop'

// Beside the map a full-height column like About's; on narrow screens a sheet that leaves the top
// half of the window, and the crash in it, in view.
const PANEL_CLASS =
  'max-md:max-h-[50dvh] md:flex md:h-full md:w-80 md:shrink-0 md:flex-col md:overflow-hidden md:rounded-none md:border-0 md:border-l'

function CrashPanelBody({ crash }: { crash: SelectedCrash }) {
  const ref = useRef<HTMLDivElement>(null)

  // Start at the details, each time a crash opens.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [crash])

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Crash details"
      tabIndex={-1}
      className="leading-relaxed md:min-h-0 md:flex-1 md:overflow-y-auto"
    >
      <CrashDetails key={`${crash.longitude},${crash.latitude}`} crash={crash} />
    </div>
  )
}

export function CrashPanel({ crash, onClose }: { crash: SelectedCrash; onClose: () => void }) {
  const isDesktop = useIsDesktop()

  // The sheet closes on Escape by itself. The column doesn't, and the focus may be on the map.
  useEffect(() => {
    if (!isDesktop) return
    function handleKeyDown(e: KeyboardEvent) {
      // Already handled when a select or calendar closed on the same key press.
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isDesktop, onClose])

  return (
    <DetailPanel label="Crash details" open onClose={onClose} className={PANEL_CLASS}>
      <CrashPanelBody crash={crash} />
    </DetailPanel>
  )
}
