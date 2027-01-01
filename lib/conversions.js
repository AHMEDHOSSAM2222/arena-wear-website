import crypto from 'node:crypto'
import { allOrders, setAds } from './orders.js'
import { metaConnection } from './meta.js'
import { purchaseOf } from './pixel.js'
import { siteUrl } from './site.js'

// Tells Meta about each purchase from the server (Meta's "Conversions API"),
// beside what the Pixel says from the customer's browser: phones and ad
// blockers stop many browsers from telling. Both use the order's number as
// the event's ID, so Meta counts an order once.
//
// - It goes right after the order is placed; the customer never waits for it.
// - When Meta doesn't answer, it is tried again (2, 4, 8… minutes later),
//   on the next order or the next time Arena calls. After 47 hours it is
//   left: Meta only joins the two when they arrive within 48.
// - The phone, name and governorate go hashed (SHA-256), as Meta asks.
// - What was kept for it (the browser's marks) is deleted once Meta has it.

const BASE = () => (process.env.META_API_URL || 'https://graph.facebook.com').replace(/\/+$/, '')
const VERSION = () => (process.env.META_API_VERSION || 'v27.0').trim()
const TIMEOUT_MS = 15_000
const GIVE_UP_MS = 47 * 60 * 60 * 1000
const REPORT_MS = 30 * 24 * 60 * 60 * 1000

const hash = (v) => crypto.createHash('sha256').update(v).digest('hex')
const small = (v) => String(v ?? '').trim().toLowerCase()
const hashed = (v) => (v ? [hash(v)] : undefined)

// The purchase as Meta takes it.
export function purchaseEvent(order) {
  const { customer, ads = {} } = order
  const [first, ...rest] = small(customer.name).split(/\s+/)
  return {
    event_name: 'Purchase',
    event_time: Math.floor(Date.parse(order.createdAt) / 1000),
    event_id: order.number,
    action_source: 'website',
    event_source_url: `${siteUrl()}/${order.lang}/order/${order.number}`,
    user_data: {
      ph: hashed(`2${customer.phone}`), // 01001234567 -> 201001234567
      fn: hashed(first),
      ln: hashed(rest.at(-1)),
      st: hashed(small(customer.governorate).replace(/[^a-z]/g, '')),
      country: hashed('eg'),
      client_ip_address: ads.ip || undefined,
      client_user_agent: ads.agent || undefined,
      fbp: ads.fbp || undefined,
      fbc: ads.fbc || undefined,
    },
    custom_data: { ...purchaseOf(order), order_id: order.number },
  }
}

// Sends one. Throws { message, code } when Meta didn't take it.
async function send({ pixel, token }, event) {
  let res
  try {
    res = await fetch(`${BASE()}/${VERSION()}/${pixel}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [event], access_token: token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (err) {
    throw Object.assign(new Error('The website could not reach Meta'), { code: null, cause: err })
  }
  let data = null
  try { data = await res.json() } catch { /* not JSON */ }
  if (res.ok && data?.events_received) return
  const e = data?.error || {}
  throw Object.assign(new Error(String(e.error_user_msg || e.message || `Meta answered ${res.status}`).slice(0, 300)), { code: e.code ?? null, subcode: e.error_subcode ?? null })
}

const dueAt = (ads) => (ads.tries ? Date.parse(ads.triedAt) + 2 ** ads.tries * 60_000 : 0)

// Sends the purchases that are due. `again`: all that wait, now (the token
// was changed).
let running = null
export function sendPurchases(options) {
  running = (running || Promise.resolve()).then(() => run(options)).catch((err) => console.error('[meta]', err))
  return running
}

async function run({ again = false, now = Date.now() } = {}) {
  const connection = metaConnection()
  for (const order of allOrders().filter((o) => o.ads?.waiting)) {
    const { ads } = order
    if (!connection || now - Date.parse(order.createdAt) > GIVE_UP_MS) {
      await setAds(order.number, connection ? { triedAt: ads.triedAt, problem: ads.problem } : null)
      continue
    }
    if (!again && dueAt(ads) > now) continue
    const triedAt = new Date(now).toISOString()
    try {
      await send(connection, purchaseEvent(order))
      await setAds(order.number, { sentAt: triedAt })
    } catch (err) {
      await setAds(order.number, { ...ads, tries: (ads.tries || 0) + 1, triedAt, problem: { message: err.message, code: err.code, subcode: err.subcode ?? null } })
    }
  }
}

// How it goes, for Arena (Website → Connection): the last 30 days.
export function purchasesStatus(now = Date.now()) {
  const list = allOrders().filter((o) => o.ads && now - Date.parse(o.createdAt) < REPORT_MS).map((o) => o.ads)
  const sent = list.filter((a) => a.sentAt)
  const last = list.filter((a) => a.sentAt || a.triedAt).sort((a, b) => String(b.sentAt || b.triedAt).localeCompare(a.sentAt || a.triedAt))[0]
  return {
    on: Boolean(metaConnection()),
    sent: sent.length,
    lastSentAt: sent.map((a) => a.sentAt).sort().at(-1) || null,
    waiting: list.filter((a) => a.waiting).length,
    problem: last?.problem || null,
  }
}
