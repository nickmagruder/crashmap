'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { SeverityDot } from '@/components/map/SeverityDot'
import type { SeverityBucket } from '@/context/FilterContext'
import { copyText } from '@/lib/clipboard'
import { severityMarks, UNKNOWN_SEVERITY_COLOR } from '@/lib/crashColors'

export type SelectedCrash = {
  longitude: number
  latitude: number
  colliRptNum: string | null
  severity: string | null
  injuryType: string | null
  mode: string | null
  crashDate: string | null
  time: string | null
  involvedPersons: number | null
  city: string | null
  county: string | null
  jurisdiction: string | null
}

// The server passes an unmapped database value through, so a severity can be none of the four.
function isSeverityBucket(severity: string | null): severity is SeverityBucket {
  return severity !== null && Object.hasOwn(severityMarks('light', false).fill, severity)
}

function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/** What is known about one crash. Whatever shows it gives it a name and handles focus. */
export function CrashDetails({ crash }: { crash: SelectedCrash }) {
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(copiedTimer.current), [])

  const handleCopyReportNum = useCallback(async (num: string) => {
    if (await copyText(num)) {
      setCopied(true)
      // Restart the timer so a second click keeps "copied" up for the full 2s
      clearTimeout(copiedTimer.current)
      copiedTimer.current = setTimeout(() => setCopied(false), 2000)
    } else {
      toast.error(`Couldn't copy the report number. Copy ${num} by hand.`, { duration: 8000 })
    }
  }, [])

  return (
    <>
      {crash.crashDate && <div className="mb-0.5 font-semibold">{formatDate(crash.crashDate)}</div>}
      {crash.time && (
        <div className="mb-1" style={{ color: 'var(--muted-foreground)' }}>
          {crash.time}
        </div>
      )}
      {(crash.severity || crash.injuryType) && (
        <div className="flex items-center gap-1.5">
          {isSeverityBucket(crash.severity) ? (
            <SeverityDot bucket={crash.severity} />
          ) : (
            <span
              data-severity="unknown"
              aria-hidden="true"
              className="rounded-full forced-colors:border-[CanvasText]! forced-colors:forced-color-adjust-none"
              style={{
                width: 10,
                height: 10,
                backgroundColor: UNKNOWN_SEVERITY_COLOR,
                flexShrink: 0,
                border: '1px solid rgba(0,0,0,0.15)',
              }}
            />
          )}
          {crash.injuryType ?? crash.severity}
        </div>
      )}
      {crash.mode && <div>{crash.mode}</div>}
      {(crash.city || crash.county) && (
        <div style={{ color: 'var(--muted-foreground)' }}>
          {[crash.city, crash.county].filter(Boolean).join(', ')}
        </div>
      )}
      {crash.jurisdiction && (
        <div style={{ color: 'var(--muted-foreground)' }}>{crash.jurisdiction}</div>
      )}
      {crash.involvedPersons != null && (
        <div style={{ color: 'var(--muted-foreground)' }}>{crash.involvedPersons} involved</div>
      )}
      {crash.colliRptNum && (
        <div
          className="mt-1 flex flex-wrap items-center gap-1"
          style={{ color: 'var(--muted-foreground)' }}
        >
          <span>
            Report #:{' '}
            <a
              href="https://wrecr.wsp.wa.gov/wrecr/order"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center"
              style={{ color: 'var(--muted-foreground)', textDecoration: 'underline' }}
            >
              {crash.colliRptNum}
              <span className="sr-only"> (opens in new window)</span>
            </a>
          </span>
          <button
            onClick={() => void handleCopyReportNum(crash.colliRptNum!)}
            aria-label={copied ? 'Report number copied' : 'Copy report number'}
            className="inline-flex size-11 items-center justify-center"
            style={{ color: 'var(--muted-foreground)' }}
          >
            {copied ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Copy size={16} aria-hidden="true" />
            )}
          </button>
          <span role="status" className="sr-only">
            {copied && 'Report number copied'}
          </span>
        </div>
      )}
      <div
        className="mt-2 flex flex-col items-start border-t pt-1.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <a
          href={`https://maps.apple.com/?ll=${crash.latitude},${crash.longitude}&z=20`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center"
          style={{ color: 'var(--primary)', textDecoration: 'underline' }}
        >
          Open in Apple Maps
          <span className="sr-only"> (opens in new window)</span>
        </a>
        <a
          href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${crash.latitude},${crash.longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center"
          style={{ color: 'var(--primary)', textDecoration: 'underline' }}
        >
          Open Street View
          <span className="sr-only"> (opens in new window)</span>
        </a>
      </div>
    </>
  )
}
