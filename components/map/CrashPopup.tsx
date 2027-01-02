'use client'

import { useEffect, useRef } from 'react'
import { Popup } from 'react-map-gl/mapbox'
import { CrashDetails, type SelectedCrash } from '@/components/map/CrashDetails'

type CrashPopupProps = {
  crash: SelectedCrash
  onClose: () => void
}

export function CrashPopup({ crash, onClose }: CrashPopupProps) {
  const contentRef = useRef<HTMLDivElement>(null)

  // Start at the crash details. Mapbox would focus the first link, which is below most of them.
  useEffect(() => {
    contentRef.current?.focus({ preventScroll: true })
  }, [crash])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Already handled when a select, calendar or overlay on top closed on the same key press.
      if (e.key === 'Escape' && !e.defaultPrevented) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <Popup
      longitude={crash.longitude}
      latitude={crash.latitude}
      onClose={onClose}
      closeButton
      closeOnClick={false}
      focusAfterOpen={false}
      anchor="bottom"
      offset={10}
      maxWidth="220px"
    >
      <div
        ref={contentRef}
        role="group"
        aria-label="Crash details"
        tabIndex={-1}
        className="px-1 py-1.5 text-[13px] leading-relaxed outline-none"
      >
        <CrashDetails crash={crash} />
      </div>
    </Popup>
  )
}
