'use client'

import { useSyncExternalStore } from 'react'
import { useTheme } from 'next-themes'
import { ColorModeToggle } from '@/components/ui/color-mode-toggle'

const subscribe = () => () => {}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  // False on the server and while hydrating: only the browser knows the saved mode.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
  const mode = theme === 'light' || theme === 'dark' ? theme : 'system'

  return (
    <ColorModeToggle className={className} mode={mounted ? mode : null} onModeChange={setTheme} />
  )
}
