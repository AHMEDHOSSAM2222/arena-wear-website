import { getCatalog } from '../../../lib/source.js'
import { recordVisit } from '../../../lib/visits.js'
import { tooMany } from '../../../lib/limits.js'

// One event of a visit (visits.js): a page opened, a piece added to the
// bag, the checkout reached. Many phones share one address on a mobile
// network, so the limit is high.
export async function POST(request) {
  try {
    const raw = await request.text()
    if (raw.length <= 5000 && !tooMany(request, 'visit', 2000)) {
      recordVisit(JSON.parse(raw), {
        agent: request.headers.get('user-agent') || '',
        host: request.headers.get('host') || '',
        slugOf: (sku) => getCatalog().products.find((p) => p.variants.some((v) => v.sku === sku))?.slug,
      })
    }
  } catch (err) {
    if (!(err instanceof SyntaxError)) console.error('[visit]', err)
  }
  return new Response(null, { status: 204 })
}
