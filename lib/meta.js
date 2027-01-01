import net from 'node:net'
import { readJson } from './storage.js'
import { siteUrl } from './site.js'
import { ipOf } from './limits.js'

// What the website's server needs to tell Meta about a purchase itself
// (conversions.js): the Pixel's ID, the token from Arena (Website →
// Connection), and the marks Meta left in the customer's browser, so Meta
// can tell which ad the order came from.
//
// The token is kept apart from the shop's details (keys.json, not
// site.json), which the pages use: it never reaches a browser.

export const KEYS = 'keys.json'
const TOKEN = /^[A-Za-z0-9_|.-]{20,600}$/

// The keys in Arena's message, checked. Null: it sent none (an older Arena).
export function checkKeys(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return { metaToken: TOKEN.test(String(raw.metaToken ?? '')) ? String(raw.metaToken) : null }
}

// { pixel, token }, or null. Only on the website's own https address: a
// test on the shop PC isn't a sale.
export function metaConnection() {
  const pixel = readJson('site.json')?.metaPixel
  const token = readJson(KEYS)?.metaToken
  return pixel && token && siteUrl().startsWith('https://') ? { pixel, token } : null
}

// ---------- The marks ----------

// Meta's own: _fbp (the browser) and _fbc (the ad that was tapped). The
// Pixel makes them, so a browser that blocks the Pixel has neither. The ad's
// mark is in the link too (fbclid), and the website keeps it itself.
export const CLICK_COOKIE = 'arena-click'
export const CLICK_DAYS = 90
const MARK = /^fb\.\d\.\d{10,16}\.[\w.-]{1,500}$/

// The ad's mark for a link that was tapped, as Meta writes it. Null without
// one, or when it is the one already `kept` (the page opened again).
export function clickMark(fbclid, kept = '', now = Date.now()) {
  const mark = `fb.1.${now}.${fbclid || ''}`
  return MARK.test(mark) && adOf(mark) !== adOf(kept) ? mark : null
}

const madeAt = (mark) => Number(mark.split('.')[2])
const adOf = (mark) => String(mark || '').split('.').slice(3).join('.')

// The marks of whoever sends this request: kept with their order until Meta
// has it. Null when Meta isn't told.
export function marksOf(request) {
  if (!metaConnection()) return null
  const cookie = (name) => { const v = request.cookies.get(name)?.value; return MARK.test(v || '') ? v : null }
  // The last ad tapped; for the same one, the Pixel's own mark.
  const [theirs, ours] = [cookie('_fbc'), cookie(CLICK_COOKIE)]
  const fbc = theirs && (!ours || adOf(ours) === adOf(theirs) || madeAt(theirs) >= madeAt(ours)) ? theirs : ours
  const ip = ipOf(request)
  return {
    fbp: cookie('_fbp'), fbc,
    ip: net.isIP(ip) ? ip : null,
    agent: (request.headers.get('user-agent') || '').slice(0, 500) || null,
  }
}
