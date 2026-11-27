import { authorized, SyncError } from '../../../../../lib/sync.js'
import { updateStatuses } from '../../../../../lib/orders.js'
import { failure, denied, readBody } from '../../respond.js'

// Where orders stand in Arena, for the customers' tracking page:
// { orders: [{ number, status, trackingNumber, orderNumber }] }.
export async function POST(request) {
  try {
    if (!authorized(request)) return denied()
    let body
    try { body = JSON.parse((await readBody(request, 1024 * 1024)).toString('utf8')) } catch (e) { if (e instanceof SyncError) throw e; throw new SyncError('Not valid JSON') }
    const done = await updateStatuses(Array.isArray(body?.orders) ? body.orders : [])
    return Response.json({ ok: true, done })
  } catch (err) {
    return failure(err)
  }
}
