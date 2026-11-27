import { authorized, SyncError } from '../../../../lib/sync.js'
import { hasMedia, MEDIA_NAME } from '../../../../lib/storage.js'
import { failure, denied, readBody } from '../respond.js'

// Which of these photos the website doesn't have yet: { names } → { missing }.
export async function POST(request) {
  try {
    if (!authorized(request)) return denied()
    let body
    try { body = JSON.parse((await readBody(request, 2 * 1024 * 1024)).toString('utf8')) } catch (e) { if (e instanceof SyncError) throw e; throw new SyncError('Not valid JSON') }
    const names = Array.isArray(body?.names) ? body.names.filter((n) => typeof n === 'string' && MEDIA_NAME.test(n)) : []
    return Response.json({ missing: names.filter((n) => !hasMedia(n)) })
  } catch (err) {
    return failure(err)
  }
}
