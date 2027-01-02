'use client'

import { Component, ReactNode } from 'react'
import * as Sentry from '@sentry/nextjs'

type Props = {
  children: ReactNode
  fallback: ReactNode
  /** A new value tries the children again after they threw. */
  resetKey?: unknown
}

type State = {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidUpdate(previous: Props, previousState: State) {
    // Only an error from before this update is retried: one thrown by the new value itself would
    // throw again at once, and be reported twice.
    if (previousState.hasError && previous.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error)
    Sentry.captureException(error)
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}
