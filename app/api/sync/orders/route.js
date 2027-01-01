import { after } from 'next/server'
import { authorized } from '../../../../lib/sync.js'
import { ordersForArena } from '../../../../lib/orders.js'
import { sendPurchases, purchasesStatus } from '../../../../lib/conversions.js'
import { failure, denied } from '../respond.js'

// The Arena system collects the orders it doesn't have yet, oldest first,
// and reads how telling Meta about purchases goes. It calls every two
// minutes, so what Meta didn't take is tried again here.
export async function GET(request) {
  try {
    if (!authorized(request)) return denied()
    const orders = ordersForArena(50).map(({ token, ads, ...order }) => order)
    after(() => sendPurchases())
    return Response.json({ orders, meta: purchasesStatus() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return failure(err)
  }
}
