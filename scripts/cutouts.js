// Makes the cut-outs of the photos already on the website (npm runs this
// before every build). New photos get theirs as they arrive from Arena.
import { cutout } from '../lib/cutout.js'
import { readJson } from '../lib/storage.js'

const catalog = readJson('catalog.json')
const photos = [...new Set((catalog?.products || []).flatMap((p) => Object.values(p.photos || {}).flat()))]
const queue = [...photos]
let made = 0
async function work() {
  while (queue.length) if (await cutout(queue.shift())) made++
}
await Promise.all([work(), work(), work()])
if (photos.length) console.log(`Photos: ${photos.length}, with a cut-out: ${made}`)
