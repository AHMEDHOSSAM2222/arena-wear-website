import { cartDetails } from '../../../lib/catalog.js'
import { getCatalog } from '../../../lib/source.js'
import { hasLocale, DEFAULT_LOCALE } from '../../../lib/i18n.js'

// What the cart needs for its pieces: name, colour, size, price and stock
// now. GET /api/cart?skus=AW-CHD-BLK-M,AW-ETE-WHT-L&lang=ar
export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const lang = hasLocale(searchParams.get('lang')) ? searchParams.get('lang') : DEFAULT_LOCALE
  const skus = String(searchParams.get('skus') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100)
  const items = cartDetails(getCatalog(), skus, lang)
  return Response.json({ items }, { headers: { 'Cache-Control': 'no-store' } })
}
