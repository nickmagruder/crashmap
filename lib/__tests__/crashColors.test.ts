import { describe, expect, it } from 'vitest'
import { SEVERITY_OPACITY, severityColors } from '@/lib/crashColors'

describe('severityColors', () => {
  it('returns the standard palette', () => {
    expect(severityColors(false)).toEqual({
      None: '#C5E1A5',
      'Minor Injury': '#FDD835',
      'Major Injury': '#F57C00',
      Death: '#B71C1C',
    })
  })

  it('returns the accessible palette', () => {
    expect(severityColors(true)).toEqual({
      None: '#44AA99',
      'Minor Injury': '#DDCC77',
      'Major Injury': '#CC6677',
      Death: '#332288',
    })
  })
})

describe('SEVERITY_OPACITY', () => {
  it('keeps the opacities the map draws with', () => {
    expect(SEVERITY_OPACITY).toEqual({
      None: 0.5,
      'Minor Injury': 0.55,
      'Major Injury': 0.7,
      Death: 0.85,
    })
  })
})
