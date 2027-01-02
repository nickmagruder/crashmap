'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { Button } from '@/components/ui/button'
import { StatusMessage } from '@/components/ui/status-message'

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <main className="flex h-dvh w-full items-center justify-center bg-background">
      <StatusMessage tone="error" className="max-w-[calc(100%-2rem)]">
        <p className="mb-2">Something went wrong.</p>
        <Button variant="ghost" onClick={reset}>
          Try again
        </Button>
      </StatusMessage>
    </main>
  )
}
