import { getCatalog, getSite, isLive } from '../../../lib/source.js'
import { metaFeed } from '../../../lib/feed.js'
import { siteUrl } from '../../../lib/site.js'

// The product feed Meta's catalog reads (feed.js). ?lang=ar for Arabic.
export const dynamic = 'force-dynamic'

export async function GET(request) {
  if (!isLive()) return new Response('The products are not here yet', { status: 404 })
  const lang = new URL(request.url).searchParams.get('lang') === 'ar' ? 'ar' : 'en'
  return new Response(metaFeed(getCatalog(), getSite(), siteUrl(), lang), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } })
}
