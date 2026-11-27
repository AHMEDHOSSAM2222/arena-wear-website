import fs from 'node:fs/promises'
import path from 'node:path'
import { MEDIA_NAME, MEDIA_TYPES, mediaDir } from '../../../lib/storage.js'

// The photos the Arena system sent. Named by their content, so they never
// change and browsers can keep them.
export async function GET(request, { params }) {
  const { name } = await params
  if (!MEDIA_NAME.test(name)) return new Response('Not found', { status: 404 })
  try {
    const data = await fs.readFile(/*turbopackIgnore: true*/ path.join(mediaDir(), name))
    return new Response(data, {
      headers: {
        'Content-Type': MEDIA_TYPES[name.split('.')[1]],
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
