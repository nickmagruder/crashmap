import { describe, it, expect } from 'vitest'
import { buildCrashGeoJson } from '../CrashLayer'

describe('buildCrashGeoJson', () => {
  it('converts valid crash items into a GeoJSON FeatureCollection', () => {
    const result = buildCrashGeoJson([
      {
        colliRptNum: 'E123',
        latitude: 47.6,
        longitude: -122.3,
        severity: 'Major Injury',
        injuryType: 'Suspected Serious Injury',
        mode: 'Bicyclist',
        crashDate: '2026-01-15',
        time: '14:30',
        involvedPersons: 2,
        city: 'Seattle',
        county: 'King',
        jurisdiction: 'Municipal',
      },
    ])

    expect(result.type).toBe('FeatureCollection')
    expect(result.features).toHaveLength(1)
    expect(result.features[0]).toEqual({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-122.3, 47.6] },
      properties: {
        colliRptNum: 'E123',
        severity: 'Major Injury',
        injuryType: 'Suspected Serious Injury',
        mode: 'Bicyclist',
        crashDate: '2026-01-15',
        time: '14:30',
        involvedPersons: 2,
        city: 'Seattle',
        county: 'King',
        jurisdiction: 'Municipal',
      },
    })
  })

  it('skips items with null latitude or longitude', () => {
    const result = buildCrashGeoJson([
      {
        colliRptNum: 'E1',
        latitude: null,
        longitude: -122.3,
        severity: 'Death',
        injuryType: null,
        mode: null,
        crashDate: null,
        time: null,
        involvedPersons: null,
        city: null,
        county: null,
        jurisdiction: null,
      },
      {
        colliRptNum: 'E2',
        latitude: 47.6,
        longitude: null,
        severity: 'Death',
        injuryType: null,
        mode: null,
        crashDate: null,
        time: null,
        involvedPersons: null,
        city: null,
        county: null,
        jurisdiction: null,
      },
    ])

    expect(result.features).toEqual([])
  })
})
