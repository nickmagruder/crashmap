import { ImageResponse } from 'next/og'
import { severityMarks } from '@/lib/crashColors'
import { SITE_NAME, SITE_URL, SOCIAL_IMAGE_ALT } from '@/lib/siteMetadata'

export const alt = SOCIAL_IMAGE_ALT
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// The dark basemap's fills, since the card is dark.
const COLORS = severityMarks('dark', false).fill
const SEVERITIES = [
  { label: 'Death', color: COLORS.Death },
  { label: 'Major injury', color: COLORS['Major Injury'] },
  { label: 'Minor injury', color: COLORS['Minor Injury'] },
  { label: 'No injury / unknown', color: COLORS.None },
]

/** Sharing card, generated at build. No emoji: ImageResponse would fetch them from a CDN. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background: '#18181b',
        color: '#fafafa',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 128 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 42, marginTop: 24, color: '#d4d4d8' }}>
          Bike and pedestrian crashes in Washington State
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex' }}>
          {SEVERITIES.map(({ label, color }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', marginRight: 36 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  marginRight: 16,
                  background: color,
                  border: '2px solid #fafafa',
                }}
              />
              <div style={{ fontSize: 30 }}>{label}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 36, marginTop: 48, color: '#d4d4d8' }}>
          {new URL(SITE_URL).host}
        </div>
      </div>
    </div>,
    size
  )
}
