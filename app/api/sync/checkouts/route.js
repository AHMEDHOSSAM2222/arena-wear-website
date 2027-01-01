import { authorized } from '../../../../lib/sync.js'
import { unfinishedCheckouts } from '../../../../lib/checkouts.js'
import { failure, denied } from '../respond.js'

// Checkouts started and left alone for half an hour, changed after ?since=.
export async function GET(request) {
  try {
    if (!authorized(request)) return denied()
    const since = new URL(request.url).searchParams.get('since')
    return Response.json({ checkouts: unfinishedCheckouts(since) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return failure(err)
  }
}
