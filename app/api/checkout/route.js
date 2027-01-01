import { getCatalog, getSite, canOrder } from '../../../lib/source.js'
import { saveCheckout } from '../../../lib/checkouts.js'
import { tooMany } from '../../../lib/limits.js'

// The checkout so far, sent while the customer fills it in (checkouts.js).
// It answers nothing: the page doesn't wait for it.
const nothing = () => new Response(null, { status: 204 })

export async function POST(request) {
  try {
    if (!canOrder() || tooMany(request, 'checkout', 300)) return nothing()
    const raw = await request.text()
    if (raw.length > 20_000) return nothing()
    saveCheckout(getCatalog(), getSite(), JSON.parse(raw))
  } catch (err) {
    if (!(err instanceof SyntaxError)) console.error('[checkout]', err)
  }
  return nothing()
}
