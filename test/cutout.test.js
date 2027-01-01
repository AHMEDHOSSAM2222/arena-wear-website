import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import sharp from 'sharp'

process.env.STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-cutout-'))
const { cutout } = await import('../lib/cutout.js')
const media = path.join(process.env.STORAGE_DIR, 'media')
fs.mkdirSync(media, { recursive: true })
after(() => fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true }))

// A dark figure on a ground, saved like a photo that came from Arena.
async function photo(ground) {
  const figure = Buffer.from('<svg width="240" height="600"><ellipse cx="120" cy="300" rx="120" ry="300" fill="#331122"/></svg>')
  const file = await sharp({ create: { width: 800, height: 1000, channels: 3, background: ground } })
    .composite([{ input: figure, left: 280, top: 200 }]).jpeg({ quality: 95 }).toBuffer()
  const name = `${crypto.createHash('sha256').update(file).digest('hex')}.jpg`
  fs.writeFileSync(path.join(media, name), file)
  return `/media/${name}`
}

test('a photo on white gives the figure alone, once', async () => {
  const src = await photo('#ffffff')
  const cut = await cutout(src)
  assert.match(cut.src, /^\/media\/[0-9a-f]{64}\.webp$/)
  assert.ok(Math.abs(cut.width / cut.height - 0.4) < 0.03, `${cut.width}x${cut.height}`)
  assert.ok(!cut.top && !cut.side && !cut.bottom)
  const { data, info } = await sharp(path.join(media, path.basename(cut.src))).raw().toBuffer({ resolveWithObject: true })
  assert.equal(info.channels, 4)
  assert.equal(data[3], 0, 'the corner is see-through')
  assert.equal(data[(Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 4 + 3], 255, 'the figure is not')
  const files = fs.readdirSync(media).length
  assert.deepEqual(await cutout(src), cut)
  assert.equal(fs.readdirSync(media).length, files)
})

test('a photo with a background of its own stays whole', async () => {
  assert.equal(await cutout(await photo('#88a0b8')), null)
})

test('a missing photo or a strange name gives none, without an error', async () => {
  assert.equal(await cutout(`/media/${'0'.repeat(64)}.jpg`), null)
  assert.equal(await cutout('/media/../site.json'), null)
  assert.equal(await cutout(null), null)
})
