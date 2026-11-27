import { revalidatePath } from 'next/cache'
import { getCatalog, getSite, canOrder } from '../../../lib/source.js'
import { priceOrder, placeOrder, publicOrder, OrderError } from '../../../lib/orders.js'

// A customer places an order. Everything is checked again here: the
// details, each piece's price now, the stock (less what other orders not
// yet in Arena hold), and the shipping for the governorate.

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
    let body
    try { body = await request.json() } catch { throw new OrderError('Not valid JSON') }
    // A box only robots fill in.
    if (body?.website) throw new OrderError('Not accepted', 400)
    if (tooMany(request)) throw new OrderError('Too many orders from here — please wait a few minutes or message us on WhatsApp', 429)
    const priced = priceOrder(getCatalog(), getSite(), body)
    const order = await placeOrder(priced)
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
