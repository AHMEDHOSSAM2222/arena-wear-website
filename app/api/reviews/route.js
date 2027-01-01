import { getCatalog, isLive } from '../../../lib/source.js'
import { saveReview, ReviewError } from '../../../lib/reviews.js'
import { tooMany } from '../../../lib/limits.js'

// A customer writes a review. It shows once the shop has read it.
export async function POST(request) {
  try {
    const raw = await request.text()
    const body = raw.length <= 10_000 ? JSON.parse(raw) : {}
    // A box only robots fill in.
    if (!isLive() || body.website) return Response.json({ message: 'Not accepted' }, { status: 400 })
    if (tooMany(request, 'review', 10)) return Response.json({ message: 'Too many reviews from here — please wait a few minutes' }, { status: 429 })
    saveReview(getCatalog(), body)
    return Response.json({ ok: true }, { status: 201 })
  } catch (err) {
    if (err instanceof ReviewError) return Response.json({ message: err.message, errors: err.errors }, { status: 400 })
    if (err instanceof SyntaxError) return Response.json({ message: 'Not valid JSON' }, { status: 400 })
    console.error('[review]', err)
    return Response.json({ message: 'Your review could not be sent. Please try again.' }, { status: 500 })
  }
}
