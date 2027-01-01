import { authorized } from '../../../../lib/sync.js'
import { visitsSince } from '../../../../lib/visits.js'
import { failure, denied } from '../respond.js'

// The visits with something new after ?since=, each whole.
export async function GET(request) {
  try {
    if (!authorized(request)) return denied()
    const since = new URL(request.url).searchParams.get('since')
    return Response.json(visitsSince(since), { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return failure(err)
  }
}
