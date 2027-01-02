// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ErrorPage from '@/app/error'

const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', () => ({ captureException }))

afterEach(cleanup)

describe('the error page', () => {
  it('shows an alert with a button that retries, and reports the error', async () => {
    const reset = vi.fn()
    const error = new Error('boom')
    const { container } = render(<ErrorPage error={error} reset={reset} />)

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Something went wrong.')
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

    expect(reset).toHaveBeenCalledOnce()
    expect(captureException).toHaveBeenCalledWith(error)
    expect((await axe(container)).violations).toEqual([])
  })
})
