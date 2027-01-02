// How often one visitor may do something in ten minutes, so nobody fills
// the website's storage or guesses codes: `what` is counted by itself.
const WINDOW_MS = 10 * 60 * 1000
const kinds = new Map() // what -> Map(ip -> times)

export const ipOf = (request) => (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local'

// What a visitor sent, as text, or null when it is longer than it can
// honestly be (an order is a few thousand letters).
export async function bodyOf(request, max = 50_000) {
  if (Number(request.headers.get('content-length') || 0) > max) return null
  const raw = await request.text()
  return raw.length <= max ? raw : null
}

export function tooMany(request, what, limit) {
  if (!kinds.has(what)) kinds.set(what, new Map())
  const recent = kinds.get(what)
  const ip = ipOf(request)
  const now = Date.now()
  const times = (recent.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  if (times.length >= limit) return true
  times.push(now)
  recent.set(ip, times)
  if (recent.size > 5000) recent.clear()
  return false
}
