// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MapControlButton } from '@/components/map/MapControlButton'

afterEach(cleanup)

const button = () => screen.getByRole('button', { name: 'Tilt map' })

describe('MapControlButton', () => {
  it('names the button with its label, as a tooltip too', () => {
    render(
      <MapControlButton label="Tilt map" onClick={() => {}}>
        <svg aria-hidden="true" />
      </MapControlButton>
    )
    expect(button().getAttribute('aria-label')).toBe('Tilt map')
    expect(button().getAttribute('title')).toBe('Tilt map')
  })

  it.each([true, false])('says whether it is pressed (%s)', (pressed) => {
    render(
      <MapControlButton label="Tilt map" pressed={pressed} onClick={() => {}}>
        <svg aria-hidden="true" />
      </MapControlButton>
    )
    expect(button().getAttribute('aria-pressed')).toBe(String(pressed))
  })

  it('has no pressed state when it is not a toggle', () => {
    render(
      <MapControlButton label="Tilt map" onClick={() => {}}>
        <svg aria-hidden="true" />
      </MapControlButton>
    )
    expect(button().hasAttribute('aria-pressed')).toBe(false)
  })

  it('forwards its ref to the button', () => {
    const ref = createRef<HTMLButtonElement>()
    render(
      <MapControlButton ref={ref} label="Tilt map" onClick={() => {}}>
        <svg aria-hidden="true" />
      </MapControlButton>
    )
    expect(ref.current).toBe(button())
  })

  it('passes the click event on, so a panel can remember which button opened it', () => {
    const onClick = vi.fn((event: { currentTarget: EventTarget }) => event.currentTarget)
    render(
      <MapControlButton label="Tilt map" onClick={onClick}>
        <svg aria-hidden="true" />
      </MapControlButton>
    )
    fireEvent.click(button())
    expect(onClick).toHaveReturnedWith(button())
  })
})
