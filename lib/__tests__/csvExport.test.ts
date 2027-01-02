import { describe, expect, it } from 'vitest'
import { generateCsv } from '@/lib/csv-export'

describe('generateCsv', () => {
  it('starts with a BOM and the headers, and leaves missing values empty', () => {
    const [header, row] = generateCsv([{ colliRptNum: 'A1', involvedPersons: 0 }]).split('\r\n')
    expect(header.startsWith('\ufeffCollision Report #,Date,Time,')).toBe(true)
    expect(row).toBe('A1,,,,,,,,,,,0,,')
  })

  it('quotes a value holding a comma, a quote or a line break', () => {
    const csv = generateCsv([
      { colliRptNum: 'A,1', city: 'The "Junction"', jurisdiction: 'City\nStreet' },
    ])
    expect(csv).toContain('"A,1",')
    expect(csv).toContain('"The ""Junction"""')
    expect(csv).toContain('"City\nStreet"')
  })

  it('quotes a value holding a carriage return', () => {
    expect(generateCsv([{ colliRptNum: 'A\rB' }])).toContain('"A\rB",')
  })

  it('keeps text from being read as a formula, but leaves numbers alone', () => {
    const row = generateCsv([{ colliRptNum: '=1+1', city: '@name', longitude: -122.3 }])
    expect(row).toContain("'=1+1,")
    expect(row).toContain("'@name")
    expect(row).toContain(',-122.3')
  })
})
