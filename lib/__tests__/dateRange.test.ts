import { describe, expect, it } from 'vitest'
import { checkRange } from '@/lib/dateRange'

const bounds = { minDate: '2015-01-01', maxDate: '2026-12-31' }

describe('checkRange', () => {
  it.each([
    ['', '2026-01-01'],
    ['2026-01-01', ''],
    ['0002-01-01', '2026-01-01'],
    ['1899-12-31', '2026-01-01'],
    ['2026-01-01', '20261-01-01'],
  ])('calls %j to %j unfinished', (start, end) => {
    expect(checkRange(start, end, bounds)).toBe('incomplete')
  })

  it('rejects a start after the end', () => {
    expect(checkRange('2026-02-02', '2026-02-01', bounds)).toEqual({
      error: 'Start date must be on or before the end date.',
    })
  })

  it.each([
    ['2014-12-31', '2026-01-01'],
    ['2026-01-01', '2027-01-01'],
  ])('names both limits for %s to %s', (start, end) => {
    expect(checkRange(start, end, bounds)).toEqual({
      error: 'Dates must be between 01/01/2015 and 12/31/2026.',
    })
  })

  it('returns a valid pair, a single day included', () => {
    expect(checkRange('2015-01-01', '2026-12-31', bounds)).toEqual({
      startDate: '2015-01-01',
      endDate: '2026-12-31',
    })
    expect(checkRange('2026-01-01', '2026-01-01', bounds)).toEqual({
      startDate: '2026-01-01',
      endDate: '2026-01-01',
    })
  })

  it('has no limits without bounds', () => {
    expect(checkRange('1950-01-01', '2050-01-01', null)).toEqual({
      startDate: '1950-01-01',
      endDate: '2050-01-01',
    })
  })
})
