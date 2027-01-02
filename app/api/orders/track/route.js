import { trackOrder, publicOrder } from '../../../../lib/orders.js'
import { bodyOf } from '../../../../lib/limits.js'

// A customer's own order, by its number and the phone it was placed with.
// POST, so the phone number isn't written in addresses and logs.
const tries = new Map()

export async function POST(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local'
  const now = Date.now()
  const times = (tries.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000)
  if (times.length >= 30) return Response.json({ message: 'Too many tries — please wait a few minutes' }, { status: 429 })
  times.push(now)
  tries.set(ip, times)
  if (tries.size > 5000) tries.clear()
  let body = {}
  try { body = JSON.parse(await bodyOf(request, 2000)) } catch { /* empty */ }
  const order = trackOrder(body?.number, body?.phone)
  if (!order) return Response.json({ message: 'No order with that number and phone' }, { status: 404 })
  return Response.json({ order: publicOrder(order) }, { headers: { 'Cache-Control': 'no-store' } })
}
