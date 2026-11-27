import { authorized, SyncError } from '../../../../../lib/sync.js'
import { markReceived, raiseCounter } from '../../../../../lib/orders.js'
import { failure, denied, readBody } from '../../respond.js'

// The Arena system has these orders: { orders: [{ number, orderNumber, waiting }],
// highest }. highest is the last website order number Arena has; the next
// order is numbered after it (see raiseCounter).
export async function POST(request) {
  try {
    if (!authorized(request)) return denied()
    let body
    try { body = JSON.parse((await readBody(request, 1024 * 1024)).toString('utf8')) } catch (e) { if (e instanceof SyncError) throw e; throw new SyncError('Not valid JSON') }
    const done = await markReceived(Array.isArray(body?.orders) ? body.orders : [])
    if (body?.highest) await raiseCounter(body.highest)
    return Response.json({ ok: true, done })
  } catch (err) {
    return failure(err)
  }
}
