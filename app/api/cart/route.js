import { cartDetails } from '../../../lib/catalog.js'
import { getCatalog, getSite } from '../../../lib/source.js'
import { automaticOffers, offerByCode, normalizeCode } from '../../../lib/offers.js'
import { codeUse } from '../../../lib/orders.js'
import { tooMany } from '../../../lib/limits.js'
import { hasLocale, DEFAULT_LOCALE } from '../../../lib/i18n.js'

// What the cart needs for its pieces: name, colour, size, price and stock
// now, and the offers that count by themselves. A code the customer typed
// is looked up here: the codes themselves are never sent to the browser.
// GET /api/cart?skus=AW-CHD-BLK-M,AW-ETE-WHT-L&lang=ar&code=...
export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const lang = hasLocale(searchParams.get('lang')) ? searchParams.get('lang') : DEFAULT_LOCALE
  const skus = String(searchParams.get('skus') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100)
  const items = cartDetails(getCatalog(), skus, lang)
  const { offers } = getSite()
  const code = normalizeCode(searchParams.get('code'))
  let coded = null
  if (code) {
    if (tooMany(request, 'code', 40)) return Response.json({ message: 'Too many tries — please wait a few minutes' }, { status: 429 })
    const offer = offerByCode(offers, code)
    const over = offer?.usageLimit && codeUse(offer.id).used >= offer.usageLimit
    coded = { code, offer: offer && !over ? offer : null, problem: offer ? (over ? 'over' : null) : 'unknown' }
  }
  return Response.json({ items, offers: automaticOffers(offers), coded }, { headers: { 'Cache-Control': 'no-store' } })
}
