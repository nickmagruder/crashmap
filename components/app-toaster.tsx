'use client'

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      position="top-center"
      offset={32}
      // On mobile (≤600px) Sonner switches to full-width mode and uses --mobile-offset-*.
      // Push top offset down enough to clear the top button row (top-4 + h-9 ≈ 52px).
      mobileOffset={{ top: 80, right: 16, left: 16, bottom: 16 }}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
          // Sonner sets the system font on its container.
          fontFamily: 'var(--font-sans), sans-serif',
          // An open mobile overlay blocks pointer events outside itself; toasts sit above it.
          pointerEvents: 'auto',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
