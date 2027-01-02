import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getCatalog, getSite, canOrder } from '../../../lib/source.js'
import { priceOrder, placeOrder, publicOrder, OrderError } from '../../../lib/orders.js'
import { CHECKOUT_ID, finishCheckout } from '../../../lib/checkouts.js'
import { recordOrder } from '../../../lib/visits.js'
import { marksOf } from '../../../lib/meta.js'
import { adOf } from '../../../lib/ads.js'
import { sendPurchases } from '../../../lib/conversions.js'
import { bodyOf } from '../../../lib/limits.js'

// A customer places an order. Everything is checked again here: the
// details, each piece's price now, the stock (less what other orders not
// yet in Arena hold), the offers and the code, and the shipping for the governorate.

const recent = new Map() // ip -> times of its last orders
const LIMIT = 6
const WINDOW_MS = 10 * 60 * 1000

function tooMany(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local'
  const now = Date.now()
  const times = (recent.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  if (times.length >= LIMIT) return true
  times.push(now)
  recent.set(ip, times)
  if (recent.size > 5000) recent.clear()
  return false
}

export async function POST(request) {
  try {
    if (!canOrder()) throw new OrderError('Ordering from the website is not open yet', 503)
    const raw = await bodyOf(request)
    if (raw === null) throw new OrderError('Too much in one order', 413)
    let body
    try { body = JSON.parse(raw) } catch { throw new OrderError('Not valid JSON') }
    // A box only robots fill in.
    if (body?.website) throw new OrderError('Not accepted', 400)
    if (tooMany(request)) throw new OrderError('Too many orders from here — please wait a few minutes or message us on WhatsApp', 429)
    const site = getSite()
    const priced = priceOrder(getCatalog(), site, body)
    const checkoutId = CHECKOUT_ID.test(String(body?.checkoutId || '')) ? String(body.checkoutId) : null
    let marks = null
    try { marks = marksOf(request) } catch (err) { console.error('[meta]', err) } // never stops an order
    const fromAd = adOf(request)
    const order = await placeOrder({ ...priced, checkoutId, ...(fromAd ? { fromAd } : {}), ...(marks ? { ads: { waiting: true, ...marks } } : {}) }, site.offers)
    if (marks) after(() => sendPurchases())
    // Nothing is unfinished now, and the visit ended in an order. Neither
    // may ever fail an order that is already placed.
    try { finishCheckout(checkoutId); recordOrder(body.visit, order.number) } catch (err) { console.error('[order]', err) }
    // The pages of what was bought show the lower stock.
    for (const slug of new Set(order.items.map((l) => l.slug))) {
      revalidatePath(`/en/products/${slug}`)
      revalidatePath(`/ar/products/${slug}`)
    }
    return Response.json({ ok: true, number: order.number, token: order.token, order: publicOrder(order) }, { status: 201 })
  } catch (err) {
    if (err instanceof OrderError) return Response.json({ message: err.message, ...err.extra }, { status: err.status })
    console.error('[order]', err)
    return Response.json({ message: 'Your order could not be placed. Please try again, or message us on WhatsApp.' }, { status: 500 })
  }
}
