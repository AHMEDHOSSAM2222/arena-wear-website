import fs from 'node:fs'
import path from 'node:path'
import { storageDir } from './storage.js'

// Counting visits, by the website itself: no outside service, and nothing
// that says who the visitor is. The browser keeps a random visitor number
// and a visit number (new after half an hour away) and tells the website
// what happened (lib/visit-client.js). Each event is a line of the day's
// file, storage/visits/2027-01-31.jsonl:
//
//   { t, s, v, e, x }   when, the visit, the visitor, what happened
//     e: 'p' a page (x: the product, on a product's page)
//        'a' added to the bag (x: the product)
//        'c' reached the checkout
//        'o' ordered (x: the order's number)
//   and on a visit's first line: src where it came from, cmp the campaign,
//   d phone / tablet / computer, g the language
//
// Arena collects them as visits (Website → Visits) on every sync.

const ID = /^[a-z0-9-]{16,40}$/i
const DAY = 24 * 60 * 60 * 1000
const KEEP_DAYS = 60
const MAX_FILE = 25 * 1024 * 1024

const dir = () => path.join(storageDir(), 'visits')
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10)
const clean = (v, max) => String(v ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, max)

// Programs, not people: search engines, link previews, monitors.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|whatsapp\/|telegram|headless|lighthouse|pingdom|uptime|curl|wget|python|node-fetch|axios|okhttp|java\/|go-http/i
export const isBot = (agent) => !agent || BOT.test(agent)

export function deviceOf(agent) {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(agent)) return 'tablet'
  return /mobi|iphone|ipod|android/i.test(agent) ? 'phone' : 'computer'
}

// Where a visit came from: the apps' own browsers say who they are, then
// what the link says (utm_source, the ads' click marks), then the page
// before. Another website is named by its address.
const SOURCES = [
  ['Instagram', /instagram|^ig$/i],
  ['Facebook', /facebook|^fb$|^meta$|messenger/i],
  ['TikTok', /tiktok|bytedance|musical_ly|trill/i],
  ['WhatsApp', /whatsapp|^wa\.me$/i],
  ['Snapchat', /snapchat/i],
  ['YouTube', /youtube|youtu\.be/i],
  ['X', /twitter|^t\.co$|^x\.com$/i],
  ['Google', /google/i],
  ['Bing', /bing/i],
]
const known = (text) => SOURCES.find(([, re]) => re.test(text || ''))?.[0]

export function sourceOf({ agent = '', referrer = '', query = '', host = '' }) {
  const q = new URLSearchParams(String(query).slice(0, 2000))
  const utm = clean(q.get('utm_source'), 60)
  if (/instagram/i.test(agent)) return 'Instagram'
  if (/FBAN|FBAV|FB_IAB/.test(agent)) return 'Facebook'
  if (/tiktok|bytedance|musical_ly|trill/i.test(agent)) return 'TikTok'
  if (/snapchat/i.test(agent)) return 'Snapchat'
  if (utm) return known(utm) || utm.toLowerCase()
  if (q.has('ttclid')) return 'TikTok'
  if (q.has('gclid')) return 'Google'
  let from = ''
  try {
    const url = new URL(referrer)
    from = url.protocol === 'android-app:' ? url.host : url.hostname.replace(/^www\./, '')
  } catch { /* none */ }
  if (from && from !== String(host).split(':')[0].replace(/^www\./, '')) return known(from) || from.slice(0, 80)
  if (q.has('fbclid')) return 'Facebook'
  return 'Direct'
}

function append(event) {
  const file = path.join(dir(), `${dayOf(event.t)}.jsonl`)
  fs.mkdirSync(/*turbopackIgnore: true*/ dir(), { recursive: true })
  try { if (fs.statSync(/*turbopackIgnore: true*/ file).size > MAX_FILE) return false } catch { clearOld(event.t) }
  fs.appendFileSync(/*turbopackIgnore: true*/ file, `${JSON.stringify(event)}\n`)
  return true
}

const days = () => { try { return fs.readdirSync(/*turbopackIgnore: true*/ dir()).filter((n) => /^\d{4}-\d\d-\d\d\.jsonl$/.test(n)).map((n) => n.slice(0, 10)).sort() } catch { return [] } }

// Once a day (its first event): the files Arena has had for two months go.
function clearOld(now) {
  for (const day of days()) if (day < dayOf(now - KEEP_DAYS * DAY)) { try { fs.unlinkSync(/*turbopackIgnore: true*/ path.join(dir(), `${day}.jsonl`)) } catch { /* next time */ } }
}

// One event from a browser. `slugOf` finds a piece's product.
export function recordVisit(body = {}, { agent = '', host = '', slugOf = () => null, now = Date.now() } = {}) {
  if (!ID.test(String(body.s || '')) || !ID.test(String(body.v || '')) || isBot(agent)) return false
  const event = { t: now, s: String(body.s), v: String(body.v), e: body.e }
  if (body.e === 'p') {
    const slug = /^\/(?:en|ar)\/products\/([a-z0-9-]{1,100})$/.exec(String(body.path || ''))?.[1]
    if (slug) event.x = slug
  } else if (body.e === 'a') {
    const slug = slugOf(clean(body.sku, 100))
    if (!slug) return false
    event.x = slug
  } else if (body.e !== 'c') return false
  if (body.first === true) {
    event.src = sourceOf({ agent, host, referrer: clean(body.referrer, 500), query: body.query })
    const campaign = clean(new URLSearchParams(String(body.query || '').slice(0, 2000)).get('utm_campaign'), 120)
    if (campaign) event.cmp = campaign
    event.d = deviceOf(agent)
    event.g = /^\/ar(\/|$)/.test(String(body.path || '')) ? 'ar' : 'en'
  }
  return append(event)
}

// The order a visit ended in, written down by the website itself.
export function recordOrder(visit, number, now = Date.now()) {
  if (!ID.test(String(visit?.s || '')) || !ID.test(String(visit?.v || ''))) return false
  return append({ t: now, s: String(visit.s), v: String(visit.v), e: 'o', x: number })
}

// The visits with something new since `since` (the last Arena has), each
// whole, in the order they last did something.
export function visitsSince(since = null, limit = 1000) {
  const after = since ? Date.parse(since) : 0
  const from = after ? dayOf(after - DAY) : ''
  const visits = new Map()
  for (const day of days()) {
    if (day < from) continue
    for (const line of fs.readFileSync(/*turbopackIgnore: true*/ path.join(dir(), `${day}.jsonl`), 'utf8').split('\n')) {
      if (!line) continue
      let e
      try { e = JSON.parse(line) } catch { continue } // half a line: the power went out
      let visit = visits.get(e.s)
      if (!visit) {
        visit = { id: e.s, visitor: e.v, startedAt: e.t, lastAt: e.t, source: null, campaign: null, device: null, lang: null, pages: 0, viewed: [], added: [], inBag: false, atCheckout: false, order: null }
        visits.set(e.s, visit)
      }
      visit.lastAt = Math.max(visit.lastAt, e.t)
      if (e.src && !visit.source) Object.assign(visit, { source: e.src, campaign: e.cmp || null, device: e.d || null, lang: e.g || null })
      if (e.e === 'p') {
        visit.pages += 1
        if (e.x && !visit.viewed.includes(e.x) && visit.viewed.length < 100) visit.viewed.push(e.x)
      } else if (e.e === 'a') {
        visit.inBag = true
        if (!visit.added.includes(e.x) && visit.added.length < 100) visit.added.push(e.x)
      } else if (e.e === 'c') {
        visit.atCheckout = true
        visit.inBag = true // filled on an earlier visit, or by a link
      } else if (e.e === 'o') visit.order = e.x
    }
  }
  const changed = [...visits.values()].filter((v) => v.lastAt >= after).sort((a, b) => a.lastAt - b.lastAt)
  return {
    visits: changed.slice(0, limit).map((v) => ({ ...v, startedAt: new Date(v.startedAt).toISOString(), lastAt: new Date(v.lastAt).toISOString() })),
    more: changed.length > limit,
  }
}
