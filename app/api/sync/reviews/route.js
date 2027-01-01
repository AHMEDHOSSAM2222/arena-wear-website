import { authorized } from '../../../../lib/sync.js'
import { reviewsForArena } from '../../../../lib/reviews.js'
import { failure, denied } from '../respond.js'

// What customers wrote and Arena doesn't have yet.
export async function GET(request) {
  try {
    if (!authorized(request)) return denied()
    return Response.json({ reviews: reviewsForArena() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return failure(err)
  }
}
