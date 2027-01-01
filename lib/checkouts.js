import fs from 'node:fs'
import path from 'node:path'
import { storageDir, writeFileAtomic } from './storage.js'
import { normalizePhone } from './phone.js'
import { colorOf, variantPrice } from './catalog.js'
import { pick } from './i18n.js'
import { priceBag, automaticOffers, offerByCode } from './offers.js'

// Checkouts that were started: once a customer has written their mobile
// number, what they have so far is kept (storage/checkouts/<id>.json), and
// goes when the order is placed. Arena collects the ones left alone for
// half an hour (Website → Unfinished), so the shop can message the
// customer. The checkout page says so under the number.

export const CHECKOUT_ID = /^[a-z0-9-]{16,40}$/i
export const QUIET_MS = 30 * 60 * 1000
const KEEP_MS = 30 * 24 * 60 * 60 * 1000
const MOST = 5000

const dir = () => path.join(storageDir(), 'checkouts')
const fileOf = (id) => path.join(dir(), `${id}.json`)
const clean = (v, max) => String(v ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const names = () => { try { return fs.readdirSync(/*turbopackIgnore: true*/ dir()).filter((n) => n.endsWith('.json')) } catch { return [] } }
const read = (id) => { try { return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ fileOf(id), 'utf8')) } catch { return null } }

// Keeps what the customer has so far; null (nothing kept) without a usable
// number or without a piece the shop sells.
export function saveCheckout(catalog, site, input = {}, now = new Date()) {
  const id = String(input.id || '')
  const phone = normalizePhone(input.phone)
  if (!CHECKOUT_ID.test(id) || !phone) return null
  const items = []
  for (const l of (Array.isArray(input.items) ? input.items : []).slice(0, 20)) {
    const quantity = Number(l?.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20 || items.some((x) => x.sku === l.sku)) continue
    for (const p of catalog.products) {
      const v = p.variants.find((x) => x.sku === l.sku)
      if (!v) continue
      const color = colorOf(catalog, v.color).name
      items.push({
        sku: v.sku, slug: p.slug, name: pick(p.name, 'en'), nameAr: pick(p.name, 'ar'),
        colorName: pick(color, 'en'), colorNameAr: pick(color, 'ar'), size: v.size, quantity, price: variantPrice(p, v),
      })
    }
  }
  if (!items.length) return null
  const before = read(id)
  if (!before && names().length >= MOST) return null
  const bag = priceBag(items, automaticOffers(site.offers), input.code ? offerByCode(site.offers, input.code) : null)
  const governorate = (site.shipping || []).find((g) => g.name?.en === input.governorate)?.name.en || null
  const checkout = {
    id, phone, name: clean(input.name, 120), governorate, area: clean(input.area, 120),
    lang: input.lang === 'ar' ? 'ar' : 'en', items, total: bag.total,
    startedAt: before?.startedAt || now.toISOString(), changedAt: now.toISOString(),
  }
  writeFileAtomic(fileOf(id), JSON.stringify(checkout))
  return checkout
}

// The order was placed: nothing is unfinished.
export function finishCheckout(id) {
  if (!CHECKOUT_ID.test(String(id || ''))) return
  try { fs.unlinkSync(/*turbopackIgnore: true*/ fileOf(id)) } catch { /* it was never kept */ }
}

// The ones left alone for half an hour and changed since `since` (the last
// Arena has), oldest first. Those older than a month go.
export function unfinishedCheckouts(since = null, limit = 200, now = Date.now()) {
  const after = since ? Date.parse(since) : 0
  const out = []
  for (const name of names()) {
    const c = read(name.slice(0, -5))
    const changed = c ? Date.parse(c.changedAt) : NaN
    if (Number.isNaN(changed)) continue
    if (now - changed > KEEP_MS) { finishCheckout(c.id); continue }
    if (changed > after && now - changed >= QUIET_MS) out.push(c)
  }
  return out.sort((a, b) => a.changedAt.localeCompare(b.changedAt)).slice(0, limit)
}
