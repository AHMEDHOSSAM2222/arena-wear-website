import { SyncError } from '../../../lib/sync.js'

// The answer for a failed sync request, in a form the Arena system shows.
export function failure(err) {
  if (err instanceof SyncError) return Response.json({ message: err.message, ...err.extra }, { status: err.status })
  console.error('[sync]', err)
  return Response.json({ message: 'The website could not save it. See its log.' }, { status: 500 })
}

export const denied = () => Response.json({ message: 'Wrong key: check the key in Arena → Website → Connection.' }, { status: 401 })

export async function readBody(request, limit) {
  const declared = Number(request.headers.get('content-length') || 0)
  if (declared > limit) throw new SyncError(`Too large (${Math.round(declared / 1e6)} MB)`, 413)
  const buf = Buffer.from(await request.arrayBuffer())
  if (buf.length > limit) throw new SyncError(`Too large (${Math.round(buf.length / 1e6)} MB)`, 413)
  return buf
}
