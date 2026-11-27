import { authorized, SyncError } from '../../../../lib/sync.js'
import { backupOf, restoreBackup } from '../../../../lib/orders.js'
import { failure, denied, readBody } from '../respond.js'

// The website's orders, for the nightly backup Arena keeps on the shop PC.
export async function GET(request) {
  try {
    if (!authorized(request)) return denied()
    return Response.json(backupOf(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return failure(err)
  }
}

// Puts a backup back (Arena → Website → Connection): adds the orders this
// website doesn't have, and continues the order numbers after them.
export async function POST(request) {
  try {
    if (!authorized(request)) return denied()
    let body
    try { body = JSON.parse((await readBody(request, 200 * 1024 * 1024)).toString('utf8')) } catch (e) { if (e instanceof SyncError) throw e; throw new SyncError('Not valid JSON') }
    try {
      return Response.json({ ok: true, ...(await restoreBackup(body)) })
    } catch (err) {
      if (err.status) throw new SyncError(err.message, err.status)
      throw err
    }
  } catch (err) {
    return failure(err)
  }
}
