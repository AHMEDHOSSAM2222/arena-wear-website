import crypto from 'node:crypto'
import path from 'node:path'
import sharp from 'sharp'
import { MEDIA_NAME, mediaDir, readJson, writeFileAtomic, writeJson } from './storage.js'

// The posters show the model without the photo's background. That works
// for the studio photos, taken on pure white: the white around the model is
// made see-through once and kept as a photo of its own. Any other photo
// has no cut-out (null), and is shown whole.

const VERSION = 1 // raise it to have every cut-out made again
const SIZE = { width: 1200, height: 1500, fit: 'inside', withoutEnlargement: true }
const WHITE = 252 // the background itself
const NEAR = 236 // its soft edge, only right beside it
const GLOW = 240 // the light it throws around hair
const HALO = 140 // that light between the strands
const DARK = 110

// Marks the white pixels joined to the seeds, and returns them.
function spread(light, width, height, seeds, mark, value) {
  const stack = [...seeds]
  const found = []
  while (stack.length) {
    const at = stack.pop()
    if (mark[at] || light[at] < WHITE) continue
    mark[at] = value
    found.push(at)
    const x = at % width
    if (x > 0) stack.push(at - 1)
    if (x < width - 1) stack.push(at + 1)
    if (at >= width) stack.push(at - width)
    if (at < width * (height - 1)) stack.push(at + width)
  }
  return found
}

// The unmarked pixels beside these ones that pass the test, each once.
function beside(from, mark, width, test) {
  const found = new Set()
  for (const at of from) {
    const x = at % width
    if (x > 0 && !background(mark, at - 1) && test(at - 1)) found.add(at - 1)
    if (x < width - 1 && !background(mark, at + 1) && test(at + 1)) found.add(at + 1)
    if (at >= width && !background(mark, at - width) && test(at - width)) found.add(at - width)
    if (at < mark.length - width && !background(mark, at + width) && test(at + width)) found.add(at + width)
  }
  return found
}
const background = (mark, at) => mark[at] === 1

// The darkest pixel within `reach` of this one.
function darkest(light, width, height, at, reach) {
  const x = at % width
  const y = (at - x) / width
  const skip = Math.ceil(reach / 6)
  let dark = 255
  for (let v = Math.max(0, y - reach); v <= Math.min(height - 1, y + reach); v += skip) {
    for (let u = Math.max(0, x - reach); u <= Math.min(width - 1, x + reach); u += skip) dark = Math.min(dark, light[v * width + u])
  }
  return dark
}

// White inside the figure: a gap between an arm and the body ends sharply at
// something dark. Lit cloth, a shoe or a zipper fades out instead.
function isGap(patch, light, width) {
  let edge = 0
  let sharpEdge = 0
  for (const at of patch) {
    for (const step of [1, -1, width, -width]) {
      if (light[at + step] >= WHITE) continue
      edge++
      if (light[at + step * 5] < 215) sharpEdge++
    }
  }
  return sharpEdge > edge * 0.4
}

// How solid each pixel is (0 see-through, 255 solid) and whether light shows
// around the figure (`glow`), or null when the photo
// wasn't taken on white, or the model can't be told from it (white clothes
// in full light). `light` is each pixel's darkest channel.
export function solidity(light, width, height) {
  const total = width * height
  const border = []
  for (let x = 0; x < width; x++) border.push(x, total - 1 - x)
  for (let y = 1; y < height - 1; y++) border.push(y * width, (y + 1) * width - 1)
  if (border.filter((at) => light[at] >= WHITE).length < border.length * 0.25) return null

  const mark = new Uint8Array(total) // 1 background, 2 white that stays
  if (spread(light, width, height, border, mark, 1).length > total * 0.97) return null
  for (let at = 0; at < total; at++) {
    if (mark[at] || light[at] < WHITE) continue
    const patch = spread(light, width, height, [at], mark, 2)
    if (patch.length > total * 0.00014 && isGap(patch, light, width)) for (const i of patch) mark[i] = 1
  }

  // Grows the background from its edge, a pixel at a time.
  let front = []
  for (let at = 0; at < total; at++) if (mark[at] === 1) front.push(at)
  const grow = (steps, test, each) => {
    let from = front
    for (let step = 0; step < steps && from.length; step++) {
      from = [...beside(from, mark, width, test)]
      for (const at of from) { mark[at] = 1; each?.(at) }
      front = front.concat(from)
    }
  }
  // Three steps into nearly-white pixels and never further, so white
  // clothes keep their own light parts.
  grow(3, (at) => light[at] >= NEAR)
  const edge = [...beside(front, mark, width, () => true)]
  const soft = edge.filter((at) => light[at] >= NEAR).length / edge.length
  if (soft > 0.35) return null

  // Hair has a white glow around it: gone where it is nearly white, and as
  // see-through as it is white between the strands. Only with something dark
  // close by; the edge of white cloth stays.
  grow(34, (at) => light[at] >= GLOW && darkest(light, width, height, at, 24) < DARK)
  const solid = new Uint8Array(total)
  for (let at = 0; at < total; at++) solid[at] = mark[at] === 1 ? 0 : 255
  grow(14, (at) => light[at] >= HALO && darkest(light, width, height, at, 7) < DARK, (at) => {
    solid[at] = Math.min(255, Math.round(((255 - light[at]) / (255 - darkest(light, width, height, at, 7))) * 300))
  })
  return { solid, glow: soft > 0.09 }
}

// A photo's cut-out, trimmed to the model: { src, width, height, glow, top,
// side }. `top` and `side` say where the photo itself cuts the model off.
async function make(name) {
  const { data, info } = await sharp(path.join(/*turbopackIgnore: true*/ mediaDir(), name)).rotate().flatten({ background: '#fff' })
    .toColourspace('srgb').resize(SIZE).raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const total = width * height
  const light = new Uint8Array(total)
  for (let at = 0; at < total; at++) light[at] = Math.min(data[at * 3], data[at * 3 + 1], data[at * 3 + 2])
  const found = solidity(light, width, height)
  if (!found) return null
  const { solid, glow } = found

  // White that showed through a pixel is taken out of its colour.
  const picture = Buffer.alloc(total * 4)
  let left = width
  let right = 0
  let top = height
  let bottom = 0
  for (let at = 0; at < total; at++) {
    const part = solid[at] / 255
    for (let c = 0; c < 3; c++) {
      picture[at * 4 + c] = part ? Math.max(0, Math.min(255, Math.round((data[at * 3 + c] - 255 * (1 - part)) / part))) : 0
    }
    picture[at * 4 + 3] = solid[at]
    if (solid[at] < 128) continue
    const x = at % width
    const y = (at - x) / width
    if (x < left) left = x
    if (x > right) right = x
    if (y < top) top = y
    if (y > bottom) bottom = y
  }
  if (right - left < width * 0.1 || bottom - top < height * 0.1) return null

  const size = { width: right - left + 1, height: bottom - top + 1 }
  const file = await sharp(picture, { raw: { width, height, channels: 4 } }).extract({ left, top, ...size })
    .webp({ quality: 84, alphaQuality: 90, effort: 3 }).toBuffer()
  const saved = `${crypto.createHash('sha256').update(file).digest('hex')}.webp`
  writeFileAtomic(path.join(mediaDir(), saved), file)
  return { src: `/media/${saved}`, ...size, glow, top: top < 3, side: left < 3 || right > width - 4 }
}

const working = new Map()

// The cut-out of a photo ("/media/<name>"), made the first time it is asked
// for; null when it has none. Never fails: without it the photo shows whole.
export async function cutout(photo) {
  const name = String(photo || '').replace(/^\/media\//, '')
  if (!MEDIA_NAME.test(name)) return null
  const note = `cutouts/${name}.json`
  const known = readJson(note)
  if (known?.version === VERSION) return known.cutout
  if (!working.has(name)) {
    working.set(name, make(name).then((made) => {
      writeJson(note, { version: VERSION, cutout: made })
      return made
    }).catch(() => null).finally(() => working.delete(name)))
  }
  return working.get(name)
}
