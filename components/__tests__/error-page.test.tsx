// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ErrorPage from '@/app/error'
import GlobalError from '@/app/global-error'

const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', () => ({ captureException }))

afterEach(cleanup)

describe('the error page', () => {
  it('shows an alert with a button that retries, and reports the error', async () => {
    const reset = vi.fn()
    const error = new Error('boom')
    const { container } = render(<ErrorPage error={error} reset={reset} />)

    const alert = within(screen.getByRole('main')).getByRole('alert')
    expect(alert.textContent).toContain('Something went wrong.')
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

    expect(reset).toHaveBeenCalledOnce()
    expect(captureException).toHaveBeenCalledWith(error)
    expect((await axe(container)).violations).toEqual([])
  })
})

describe('the global error page', () => {
  it('puts the message in a main landmark and reports the error', () => {
    const error = new Error('boom')
    // It renders its own <html>, so it goes into the document itself.
    render(<GlobalError error={error} />, { container: document })

    expect(screen.getByRole('main').textContent).toContain('Application error')
    expect(captureException).toHaveBeenCalledWith(error)
  })
})
