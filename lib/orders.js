import { shippingFee } from './shipping.js'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { storageDir, writeFileAtomic, readJson } from './storage.js'
import { pick } from './i18n.js'
import { normalizePhone } from './phone.js'
import { colorOf, variantPrice } from './catalog.js'
import { priceBag, automaticOffers, offerByCode, normalizeCode } from './offers.js'

// Orders placed on the website.
//
// Each is a file, storage/orders/<number>.json, until and after the Arena
// system collects it: Arena asks for new orders on every sync, puts each
// into its Orders (holding the pieces in the Warehouse), says it has them
// (ack), and later sends their status back for the customer's tracking
// page.
//
// Until Arena has an order, the website holds its pieces itself: the stock
// it shows is the catalog's less what those orders take, so two customers
// can't buy the last piece between two syncs.

export { normalizePhone }
export const ORDER_NUMBER = /^W-\d{5,}$/
export const PAYMENT_METHODS = ['COD', 'INSTAPAY']
export const MAX_LINES = 20
export const MAX_QUANTITY = 20

export class OrderError extends Error {
  constructor(message, status = 400, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

const ordersDir = () => path.join(storageDir(), 'orders')
const fileOf = (number) => path.join(ordersDir(), `${number}.json`)
const clean = (v, max) => String(v ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const cleanText = (v, max) => String(v ?? '').replace(/[\x00-\x09\x0b-\x1f\x7f]/g, ' ').trim().slice(0, max)
const round2 = (n) => Math.round(Number(n) * 100) / 100

// ---------- Placing an order (pure: no files) ----------

// The order as it will be saved: the customer's details checked, every
// line priced from the catalog now (never from what the browser sent),
// stock checked, the offers and the customer's code taken off, and the
// shipping for the governorate added.
// `held` is what orders Arena hasn't collected yet take: { sku: quantity }.
export function priceOrder(catalog, site, input = {}, held = {}) {
  const errors = {}
  const name = clean(input.name, 120)
  if (name.length < 2) errors.name = 'name'
  const phone = normalizePhone(input.phone)
  if (!phone) errors.phone = 'phone'
  const phone2 = input.phone2 ? normalizePhone(input.phone2) : null
  if (input.phone2 && !phone2) errors.phone2 = 'phone'
  const area = clean(input.area, 120)
  if (area.length < 2) errors.area = 'area'
  const address = cleanText(input.address, 500)
  if (address.length < 5) errors.address = 'address'
  const notes = cleanText(input.notes, 500)
  const governorate = (site.shipping || []).find((g) => g.name?.en === input.governorate)
  if (!governorate) errors.governorate = 'governorate'
  const method = PAYMENT_METHODS.includes(input.paymentMethod) ? input.paymentMethod : null
  if (!method) errors.paymentMethod = 'paymentMethod'
  if (method === 'INSTAPAY' && !site.instapay) errors.paymentMethod = 'paymentMethod'
  const reference = method === 'INSTAPAY' ? clean(input.reference, 60) : ''
  if (method === 'INSTAPAY' && reference.length < 4) errors.reference = 'reference'
  if (Object.keys(errors).length) throw new OrderError('Some details are missing or not right', 400, { errors })

  const raw = Array.isArray(input.items) ? input.items : []
  if (!raw.length) throw new OrderError('The cart is empty', 400, { errors: { items: 'empty' } })
  if (raw.length > MAX_LINES) throw new OrderError('Too many different pieces in one order', 400)

  const lang = input.lang === 'ar' ? 'ar' : 'en'
  const lines = []
  const problems = []
  for (const item of raw) {
    const sku = clean(item?.sku, 100)
    const quantity = Number(item?.quantity)
    if (!sku || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) throw new OrderError('A line of the cart is not right', 400)
    if (lines.some((l) => l.sku === sku)) throw new OrderError('A piece is in the cart twice', 400)
    let found = null
    for (const p of catalog.products) {
      const v = p.variants.find((x) => x.sku === sku)
      if (v) { found = { p, v }; break }
    }
    if (!found) { problems.push({ sku, available: 0 }); continue }
    const available = Math.max(0, found.v.stock - (held[sku] || 0))
    if (quantity > available) problems.push({ sku, available })
    const price = variantPrice(found.p, found.v)
    lines.push({
      sku, slug: found.p.slug, quantity, price, total: round2(price * quantity),
      name: pick(found.p.name, 'en'), nameAr: pick(found.p.name, 'ar'),
      color: found.v.color, colorName: pick(colorOf(catalog, found.v.color).name, 'en'), colorNameAr: pick(colorOf(catalog, found.v.color).name, 'ar'),
      size: found.v.size,
    })
  }
  if (problems.length) throw new OrderError('Some pieces are no longer available in that quantity', 409, { problems })

  const code = normalizeCode(input.code)
  const coded = code ? offerByCode(site.offers, code) : null
  if (code && !coded) throw new OrderError('This code is not valid any more', 409, { errors: { code: 'unknown' } })
  const bag = priceBag(lines, automaticOffers(site.offers), coded)
  const { subtotal } = bag
  const shipping = bag.freeShipping ? 0 : round2(shippingFee(bag.total, governorate.price, site.freeShippingAt))
  const total = round2(bag.total + shipping)
  if (input.expectedTotal != null && Math.abs(Number(input.expectedTotal) - total) > 0.005) {
    throw new OrderError('The prices changed since you opened your cart — check the new total', 409, { total })
  }
  return {
    lang,
    customer: { name, phone, phone2, governorate: governorate.name.en, governorateAr: governorate.name.ar, area, address, notes },
    items: lines,
    subtotal, discounts: bag.discounts, discount: bag.discount,
    shipping, freeShipping: bag.freeShipping, total,
    payment: { method, reference },
  }
}

// ---------- Storage ----------

let queue = Promise.resolve()
// One write at a time (numbers are given out in order).
const serially = (task) => {
  const run = queue.then(task, task)
  queue = run.catch(() => {})
  return run
}

// The orders, read again whenever the folder changes. (Next.js loads this
// file separately for pages and for each route, so a copy kept in memory
// alone would go stale: the folder's time says when to read again.)
let cache = null // { stamp, orders: Map(number -> order) }

function folderStamp() {
  try {
    const st = fs.statSync(/*turbopackIgnore: true*/ ordersDir())
    return `${st.mtimeMs}:${st.size}`
  } catch {
    return 'none'
  }
}

function load() {
  const stamp = folderStamp()
  if (cache && cache.stamp === stamp) return cache
  const orders = new Map()
  let names = []
  try { names = fs.readdirSync(/*turbopackIgnore: true*/ ordersDir()) } catch { /* none yet */ }
  for (const name of names) {
    if (!/^W-\d+\.json$/.test(name)) continue
    try { orders.set(name.slice(0, -5), JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ path.join(ordersDir(), name), 'utf8'))) } catch { /* a damaged file is skipped */ }
  }
  cache = { stamp, orders }
  return cache
}

// For tests: forget what was read.
export function resetOrderCache() { cache = null; queue = Promise.resolve() }

function save(order) {
  const { orders } = load()
  writeFileAtomic(fileOf(order.number), JSON.stringify(order, null, 1))
  orders.set(order.number, order)
  cache.stamp = folderStamp()
}

// The last number handed out: the counter, or the highest order kept.
function lastNumber() {
  const counter = readJson('orders/counter.json') || { last: 10000 }
  return Math.max(counter.last, ...[...load().orders.keys()].map((n) => Number(n.slice(2))))
}
const writeCounter = (last) => writeFileAtomic(path.join(ordersDir(), 'counter.json'), JSON.stringify({ last }))

function nextNumber() {
  const next = lastNumber() + 1
  writeCounter(next)
  return `W-${next}`
}

export const findOrder = (number) => (ORDER_NUMBER.test(String(number)) ? load().orders.get(number) || null : null)
export const allOrders = () => [...load().orders.values()].sort((a, b) => a.number.localeCompare(b.number, 'en', { numeric: true }))

// The pieces orders hold until the catalog Arena sent counts them: orders
// Arena hasn't collected, and those it collected after it last sent the
// catalog. Cancelled ones hold nothing.
export function heldStock(catalogSavedAt = null) {
  const held = {}
  const since = catalogSavedAt ? new Date(catalogSavedAt).getTime() : 0
  for (const order of load().orders.values()) {
    if (order.status === 'CANCELLED') continue
    const collected = order.arena?.receivedAt ? new Date(order.arena.receivedAt).getTime() : null
    if (collected !== null && collected <= since) continue
    for (const line of order.items) held[line.sku] = (held[line.sku] || 0) + line.quantity
  }
  return held
}

// How often a code was used (orders since cancelled don't count), and
// whether this phone has used it.
export function codeUse(offerId, phone = null) {
  let used = 0
  let byPhone = false
  for (const order of load().orders.values()) {
    if (order.status === 'CANCELLED') continue
    if (order.freeShipping?.id !== offerId && !(order.discounts || []).some((d) => d.id === offerId)) continue
    used += 1
    if (phone && order.customer.phone === phone) byPhone = true
  }
  return { used, byPhone }
}

function checkCodeUse(priced, offers) {
  for (const d of [...(priced.discounts || []), priced.freeShipping].filter((x) => x?.code)) {
    const offer = (offers || []).find((o) => o.id === d.id)
    if (!offer?.usageLimit && !offer?.once) continue
    const { used, byPhone } = codeUse(offer.id, priced.customer.phone)
    if (offer.once && byPhone) throw new OrderError('This code was already used with this number', 409, { errors: { code: 'used' } })
    if (offer.usageLimit && used >= offer.usageLimit) throw new OrderError('This code has run out', 409, { errors: { code: 'over' } })
  }
}

// `offers`: the site's, for the codes that can only be used so often.
export function placeOrder(priced, offers = []) {
  return serially(() => {
    checkCodeUse(priced, offers)
    const order = {
      number: nextNumber(),
      token: crypto.randomBytes(16).toString('hex'),
      createdAt: new Date().toISOString(),
      status: 'RECEIVED',
      ...priced,
      arena: null,
    }
    save(order)
    return order
  })
}

// ---------- What Arena does with them ----------

// The orders Arena hasn't collected yet, oldest first.
export const ordersForArena = (limit = 50) => allOrders().filter((o) => !o.arena?.receivedAt).slice(0, limit)

// Arena has these: { number, orderNumber?, waiting? }.
export function markReceived(list = []) {
  return serially(() => {
    let done = 0
    for (const item of list) {
      const order = findOrder(item?.number)
      if (!order) continue
      order.arena = {
        ...(order.arena || {}),
        receivedAt: order.arena?.receivedAt || new Date().toISOString(),
        orderNumber: clean(item.orderNumber, 32) || order.arena?.orderNumber || null,
        waiting: Boolean(item.waiting),
      }
      save(order)
      done += 1
    }
    return done
  })
}

// How telling Meta about an order stands (conversions.js); null: nothing to tell.
export function setAds(number, ads) {
  return serially(() => {
    const order = findOrder(number)
    if (!order) return
    if (ads) order.ads = ads
    else delete order.ads
    save(order)
  })
}

// The highest website order Arena has (sent on every sync): the next
// order is numbered after it. So a new server, or one whose orders were
// lost, never gives a new order the number of one Arena already has.
export function raiseCounter(highest) {
  const n = Number(String(highest ?? '').replace(/^W-/, ''))
  if (!Number.isSafeInteger(n) || n <= 0) return Promise.resolve(false)
  return serially(() => {
    if (n <= lastNumber()) return false
    writeCounter(n)
    return true
  })
}

// Where each order stands in Arena: { number, status, trackingNumber, orderNumber }.
export const ARENA_STATUSES = ['RECEIVED', 'PENDING', 'PACKING', 'READY', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED']
export function updateStatuses(list = []) {
  return serially(() => {
    let done = 0
    for (const item of list) {
      const order = findOrder(item?.number)
      if (!order || !ARENA_STATUSES.includes(item.status)) continue
      if (order.status !== item.status) (order.history ||= []).push({ status: item.status, at: new Date().toISOString() })
      order.status = item.status
      if (item.trackingNumber !== undefined) order.trackingNumber = clean(item.trackingNumber, 100) || null
      if (item.orderNumber) order.arena = { ...(order.arena || {}), orderNumber: clean(item.orderNumber, 32) }
      save(order)
      done += 1
    }
    return done
  })
}

// What a customer may see of their order (no token, no other internals).
export function publicOrder(order) {
  return {
    number: order.number,
    createdAt: order.createdAt,
    status: order.status,
    trackingNumber: order.trackingNumber || null,
    history: order.history || [],
    customer: { name: order.customer.name, governorate: order.customer.governorate, governorateAr: order.customer.governorateAr, area: order.customer.area },
    items: order.items.map((l) => ({ sku: l.sku, slug: l.slug, name: l.name, nameAr: l.nameAr, colorName: l.colorName, colorNameAr: l.colorNameAr, size: l.size, quantity: l.quantity, price: l.price, total: l.total })),
    subtotal: order.subtotal,
    discounts: (order.discounts || []).map((d) => ({ name: d.name, code: d.code, amount: d.amount })),
    shipping: order.shipping,
    freeShipping: order.freeShipping ? { name: order.freeShipping.name, code: order.freeShipping.code } : null,
    total: order.total,
    payment: { method: order.payment.method, reference: order.payment.reference || '' },
  }
}

// The customer's own order: by its number and the phone it was placed with.
export function trackOrder(number, phone) {
  const order = findOrder(String(number || '').trim().toUpperCase())
  const p = normalizePhone(phone)
  if (!order || !p || order.customer.phone !== p) return null
  return order
}

// ---------- Backups ----------
// Arena downloads this every night and keeps it on the shop PC with its
// own backups. Everything else the website has (products, texts, photos)
// Arena sends again by itself.

export function backupOf() {
  return { kind: 'arena-website-orders', version: 1, savedAt: new Date().toISOString(), last: lastNumber(), orders: allOrders() }
}

const TOKEN = /^[a-f0-9]{32}$/
const isOrder = (o) => o && typeof o === 'object' && ORDER_NUMBER.test(String(o.number)) && TOKEN.test(String(o.token))
  && !Number.isNaN(Date.parse(o.createdAt)) && Array.isArray(o.items) && o.customer && typeof o.customer === 'object'

// Puts a backup back: adds the orders this website doesn't have (an order
// it has is never replaced) and continues the numbers after the backup's.
export function restoreBackup(backup) {
  if (!backup || backup.kind !== 'arena-website-orders' || !Array.isArray(backup.orders)) {
    return Promise.reject(Object.assign(new Error('Not a backup of the website\'s orders'), { status: 400 }))
  }
  return serially(() => {
    let added = 0
    let skipped = 0
    for (const order of backup.orders) {
      if (!isOrder(order) || findOrder(order.number)) { skipped += 1; continue }
      save(order)
      added += 1
    }
    const last = Math.max(lastNumber(), Number.isSafeInteger(backup.last) ? backup.last : 0)
    writeCounter(last)
    return { added, skipped, last }
  })
}
