import { authorized } from '../../../../lib/sync.js'
import { ordersForArena } from '../../../../lib/orders.js'
import { failure, denied } from '../respond.js'

// The Arena system collects the orders it doesn't have yet, oldest first.
export async function GET(request) {
  try {
    if (!authorized(request)) return denied()
    const orders = ordersForArena(50).map(({ token, ...order }) => order)
    return Response.json({ orders }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return failure(err)
  }
}
