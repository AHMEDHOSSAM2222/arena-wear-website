import fs from 'node:fs'
import path from 'node:path'

// Where the website keeps what the Arena system sends: the catalog, the
// shop's texts, and the photos. Outside the code (STORAGE_DIR on the
// server), so updating the website never touches it.

export const storageDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || path.join(process.cwd(), 'storage'))
export const mediaDir = () => path.join(storageDir(), 'media')

// Photo files are named by their content (sha256), so a name never
// changes meaning and the files can be cached forever.
export const MEDIA_NAME = /^[a-f0-9]{64}\.(jpg|png|webp)$/
export const MEDIA_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

const cache = new Map()

// A JSON file, read again only when it changes; null when there is none.
export function readJson(name) {
  const file = path.join(storageDir(), name)
  let stat
  try { stat = fs.statSync(/*turbopackIgnore: true*/ file) } catch { return null }
  const hit = cache.get(file)
  if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit.value
  const value = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, 'utf8'))
  cache.set(file, { mtimeMs: stat.mtimeMs, size: stat.size, value })
  return value
}

// Written to a temporary file first, then moved into place, so a reader
// never sees half a file.
export function writeFileAtomic(file, data) {
  fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(/*turbopackIgnore: true*/ tmp, data)
  fs.renameSync(/*turbopackIgnore: true*/ tmp, file)
}

export function writeJson(name, value) {
  const file = path.join(storageDir(), name)
  writeFileAtomic(file, JSON.stringify(value))
  cache.delete(file)
}

// When a stored file was last written (null when there is none).
export function fileTime(name) {
  try { return fs.statSync(/*turbopackIgnore: true*/ path.join(storageDir(), name)).mtime } catch { return null }
}

export const hasMedia = (name) => MEDIA_NAME.test(name) && fs.existsSync(/*turbopackIgnore: true*/ path.join(mediaDir(), name))
