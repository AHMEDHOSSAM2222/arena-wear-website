import crypto from 'node:crypto'
import path from 'node:path'
import { authorized, SyncError } from '../../../../../lib/sync.js'
import { MEDIA_NAME, mediaDir, writeFileAtomic, hasMedia } from '../../../../../lib/storage.js'
import { cutout } from '../../../../../lib/cutout.js'
import { failure, denied, readBody } from '../../respond.js'

const MAX = 12 * 1024 * 1024

// What the file's first bytes say it is.
function kindOf(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  return null
}

// One photo, named by its content: PUT /api/sync/media/<sha256>.<jpg|png|webp>.
export async function PUT(request, { params }) {
  try {
    if (!authorized(request)) return denied()
    const { name } = await params
    if (!MEDIA_NAME.test(name)) throw new SyncError('Not a photo name the website accepts')
    if (hasMedia(name)) return Response.json({ ok: true, existed: true })
    const buf = await readBody(request, MAX)
    const [hash, ext] = name.split('.')
    if (kindOf(buf) !== ext) throw new SyncError('The file is not the kind of photo its name says')
    if (crypto.createHash('sha256').update(buf).digest('hex') !== hash) throw new SyncError('The photo arrived damaged; try again')
    writeFileAtomic(path.join(mediaDir(), name), buf)
    await cutout(`/media/${name}`) // ready before the page that shows it
    return Response.json({ ok: true })
  } catch (err) {
    return failure(err)
  }
}
