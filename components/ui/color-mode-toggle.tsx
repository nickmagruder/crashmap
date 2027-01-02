'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Mode = 'light' | 'dark' | 'system'

const names: Record<Mode, string> = { system: 'System', light: 'Light', dark: 'Dark' }

function read(storageKey: string): Mode {
  try {
    const stored = localStorage.getItem(storageKey)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

function store(storageKey: string, mode: Mode) {
  try {
    if (mode === 'system') localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, mode)
  } catch {
    // Blocked storage: the choice lasts until the page is left.
  }
}

/** System, then the look that differs from the system's, then the one that matches it. */
function after(mode: Mode): Mode {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const same = dark ? 'dark' : 'light'
  if (mode === 'system') return dark ? 'light' : 'dark'
  return mode === same ? 'system' : same
}

function Icon({ name, className }: { name: 'sun' | 'moon' | 'monitor'; className?: string }) {
  return (
    <svg
      data-icon={name}
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'sun' && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5" />
        </>
      )}
      {name === 'moon' && <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />}
      {name === 'monitor' && (
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
        </>
      )}
    </svg>
  )
}

const icons = { system: 'monitor', light: 'sun', dark: 'moon' } as const

type ColorModeToggleProps = { className?: string } & (
  | { storageKey?: string; mode?: undefined; onModeChange?: undefined }
  | { mode: Mode | null; onModeChange(mode: Mode): void; storageKey?: undefined }
)

/**
 * Cycles system, light and dark, and sets `.dark` on <html>. At rest it shows a
 * sun or a moon to match the page; for two seconds after a click, the chosen mode.
 * With `mode` and `onModeChange`, the app owns the choice and the toggle only
 * shows it and asks for the next one. A `null` mode means "not known yet".
 */
function ColorModeToggle({
  storageKey = 'color-mode',
  className,
  mode: given,
  onModeChange,
}: ColorModeToggleProps) {
  const controlled = given !== undefined
  const [mode, setMode] = useState<Mode | null>(null)
  // Clicks since it last went back to rest. Each one restarts the timer.
  const [clicks, setClicks] = useState(0)

  useEffect(() => {
    if (!clicks) return
    const timer = setTimeout(() => setClicks(0), 2000)
    return () => clearTimeout(timer)
  }, [clicks])

  // Storage only exists in the browser, so reading it during render would break hydration.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMode(read(storageKey)), [storageKey])

  useEffect(() => {
    if (controlled || !mode) return
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () =>
      document.documentElement.classList.toggle(
        'dark',
        mode === 'dark' || (mode === 'system' && system.matches)
      )
    apply()
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [controlled, mode])

  const current = (controlled ? given : mode) ?? 'system'

  return (
    <Button
      variant="ghost"
      className={cn('relative size-11 px-0 [&_svg]:size-5', className)}
      // The name and the hover text. With aria-label too, some browsers give it twice.
      title={`Color mode: ${names[current]}`}
      onClick={() => {
        const chosen = after(current)
        setClicks((count) => count + 1)
        if (onModeChange) return onModeChange(chosen)
        store(storageKey, chosen)
        setMode(chosen)
      }}
    >
      {clicks ? (
        <>
          <Icon name={icons[current]} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-full left-1/2 z-50 -translate-x-1/2 rounded-sm bg-popover text-xs text-popover-foreground"
          >
            {names[current]}
          </span>
        </>
      ) : (
        <>
          <Icon name="sun" className="dark:hidden" />
          <Icon name="moon" className="hidden dark:block" />
        </>
      )}
    </Button>
  )
}

export { ColorModeToggle }
