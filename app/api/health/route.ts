export const dynamic = 'force-dynamic'

/**
 * Render's health check, and how CI tells which build is live: Render sets `RENDER_GIT_COMMIT` to
 * the deployed commit's SHA (`null` anywhere else). `no-store` keeps a cached reply from naming an
 * older build.
 */
export function GET() {
  return Response.json(
    { status: 'ok', commit: process.env.RENDER_GIT_COMMIT || null },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
