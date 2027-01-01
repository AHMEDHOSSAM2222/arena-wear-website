import { authorized, SyncError } from '../../../../../lib/sync.js'
import { removeReviews } from '../../../../../lib/reviews.js'
import { failure, denied, readBody } from '../../respond.js'

// Arena has these reviews ({ ids }): they needn't be kept here.
export async function POST(request) {
  try {
    if (!authorized(request)) return denied()
    let body
    try { body = JSON.parse((await readBody(request, 1024 * 1024)).toString('utf8')) } catch (err) { throw err instanceof SyncError ? err : new SyncError('Not valid JSON') }
    return Response.json({ ok: true, removed: removeReviews(body?.ids) })
  } catch (err) {
    return failure(err)
  }
}
