import crypto from 'node:crypto'
import { MEDIA_NAME } from './storage.js'
import { OFFER_TYPES, normalizeCode } from './offers.js'

// What the Arena system sends, checked before the website uses it.
//
// The Arena system (on the shop PC) connects to the website — never the
// other way — with the secret key both share (SYNC_KEY here, the same key
// in Arena → Website → Connection). It sends:
//
//   PUT  /api/sync/media/<sha256>.<ext>   each photo the website lacks
//   POST /api/sync/media                  { names } → { missing }
//   POST /api/sync/catalog                { catalog, site }
//
// and collects the orders, the unfinished checkouts, the visits and the
// reviews (app/api/sync).
//
// The catalog is only saved when every photo it names is already here, so
// a page never shows a missing photo.

export class SyncError extends Error {
  constructor(message, status = 400, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

// True when the request carries the website's key. The comparison takes
// the same time whatever the key, so it can't be guessed bit by bit.
export function authorized(request, key = process.env.SYNC_KEY) {
  if (!key || key.length < 24) throw new SyncError('Syncing is not set up on the website (SYNC_KEY).', 503)
  const header = request.headers.get('authorization') || ''
  const given = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  const a = crypto.createHash('sha256').update(given).digest()
  const b = crypto.createHash('sha256').update(key).digest()
  return crypto.timingSafeEqual(a, b) && given.length > 0
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const text = (v, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : '')
const both = (v, max) => ({ en: text(v?.en, max), ar: text(v?.ar, max) || text(v?.en, max) })
const lines = (v) => ({
  en: Array.isArray(v?.en) ? v.en.map((l) => text(l, 300)).filter(Boolean).slice(0, 30) : [],
  ar: Array.isArray(v?.ar) ? v.ar.map((l) => text(l, 300)).filter(Boolean).slice(0, 30) : [],
})
const money = (v, what) => {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) throw new SyncError(`${what}: price must be 0 or more`)
  return Math.round(n * 100) / 100
}
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/
const KEY = /^[a-z0-9][a-z0-9-]{0,63}$/
// A link inside the website, written without the language: "shop",
// "collections/hoodies", "products/core-hoodie".
const LINK = /^[a-z0-9][a-z0-9\-/?=&]{0,200}$/

function media(url, used, what) {
  const name = typeof url === 'string' && url.startsWith('/media/') ? url.slice(7) : ''
  if (!MEDIA_NAME.test(name)) throw new SyncError(`${what}: not a photo the website can hold`)
  used.add(name)
  return `/media/${name}`
}

function checkCatalog(raw, used) {
  if (!isObj(raw)) throw new SyncError('The catalog is missing')
  const colors = {}
  for (const [key, c] of Object.entries(isObj(raw.colors) ? raw.colors : {})) {
    if (!KEY.test(key)) throw new SyncError(`Colour "${key}": not a usable key`)
    const hex = /^#[0-9a-fA-F]{6}$/.test(c?.hex) ? c.hex : '#999999'
    colors[key] = { name: both(c?.name, 60), hex }
  }

  const collections = []
  for (const c of Array.isArray(raw.collections) ? raw.collections : []) {
    if (!SLUG.test(c?.slug)) throw new SyncError(`Collection "${c?.slug}": not a usable address`)
    if (collections.some((x) => x.slug === c.slug)) throw new SyncError(`Collection "${c.slug}" is there twice`)
    collections.push({ slug: c.slug, name: both(c.name, 80), ...(c.image ? { image: media(c.image, used, `Collection ${c.slug}`) } : {}) })
  }

  const sizeCharts = {}
  for (const [key, chart] of Object.entries(isObj(raw.sizeCharts) ? raw.sizeCharts : {})) {
    if (!KEY.test(key)) throw new SyncError(`Size chart "${key}": not a usable key`)
    const columns = (Array.isArray(chart?.columns) ? chart.columns : []).slice(0, 8).map((c) => (typeof c === 'string' ? c : both(c, 40)))
    const rows = {}
    for (const [size, values] of Object.entries(isObj(chart?.rows) ? chart.rows : {})) {
      rows[text(size, 20)] = (Array.isArray(values) ? values : []).slice(0, columns.length).map((v) => text(String(v ?? ''), 20))
    }
    // A chart can be a picture instead of a table.
    sizeCharts[key] = { name: text(chart?.name, 80), columns, rows, ...(chart?.image ? { image: media(chart.image, used, `Size chart ${key}`) } : {}) }
  }

  const products = []
  const slugs = new Set()
  const skus = new Set()
  const list = Array.isArray(raw.products) ? raw.products : null
  if (!list) throw new SyncError('The catalog has no product list')
  if (list.length > 5000) throw new SyncError('Too many products')
  for (const p of list) {
    if (!SLUG.test(p?.slug)) throw new SyncError(`Product "${p?.slug}": not a usable address`)
    if (slugs.has(p.slug)) throw new SyncError(`Two products have the address "${p.slug}"`)
    slugs.add(p.slug)
    const name = both(p.name, 160)
    if (!name.en) throw new SyncError(`Product "${p.slug}" has no name`)
    const variants = []
    for (const v of Array.isArray(p.variants) ? p.variants : []) {
      const sku = text(v?.sku, 100)
      if (!sku) throw new SyncError(`Product "${p.slug}": a piece has no SKU`)
      if (skus.has(sku)) throw new SyncError(`SKU ${sku} is on two products`)
      skus.add(sku)
      if (!colors[v.color]) throw new SyncError(`${sku}: colour "${v.color}" is not in the colour list`)
      const stock = Number(v.stock)
      variants.push({
        sku, color: v.color, size: text(v.size, 40),
        stock: Number.isInteger(stock) && stock > 0 ? Math.min(stock, 100000) : 0,
        price: money(v.price ?? p.price, sku),
      })
    }
    if (!variants.length) throw new SyncError(`Product "${p.slug}" has no colours and sizes`)
    const productColors = [...new Set(variants.map((v) => v.color))]
    const sizes = [...new Set(variants.map((v) => v.size))]
    const photos = {}
    for (const [color, urls] of Object.entries(isObj(p.photos) ? p.photos : {})) {
      if (!productColors.includes(color)) continue
      photos[color] = (Array.isArray(urls) ? urls : []).slice(0, 20).map((u) => media(u, used, `Product ${p.slug}`))
    }
    // The collections it is in; the first is its main one. (An Arena from
    // before products could be in several sends just `collection`.)
    const inCollections = [...new Set([p.collection, ...(Array.isArray(p.collections) ? p.collections : [])])]
      .filter((slug) => collections.some((c) => c.slug === slug))
    const price = Math.min(...variants.map((v) => v.price))
    const compareAt = p.compareAtPrice == null || p.compareAtPrice === '' ? null : money(p.compareAtPrice, p.slug)
    products.push({
      slug: p.slug,
      name,
      description: both(p.description, 5000),
      details: lines(p.details),
      collection: inCollections[0] ?? null,
      collections: inCollections,
      kind: ['tee', 'longsleeve', 'hoodie', 'zip', 'sweatpants', 'varsity', 'windbreaker', 'cap', 'tote'].includes(p.kind) ? p.kind : 'tee',
      print: 'mark',
      sizeChart: sizeCharts[p.sizeChart] ? p.sizeChart : null,
      price,
      compareAtPrice: compareAt && compareAt > price ? compareAt : null,
      isNew: Boolean(p.isNew),
      createdAt: text(p.createdAt, 40),
      photos,
      images: [],
      colors: Array.isArray(p.colors) ? p.colors.filter((c) => productColors.includes(c)).concat(productColors.filter((c) => !p.colors.includes(c))) : productColors,
      sizes: Array.isArray(p.sizes) ? p.sizes.filter((s) => sizes.includes(s)).concat(sizes.filter((s) => !p.sizes.includes(s))) : sizes,
      variants,
    })
  }
  return { colors, collections, products, sizeCharts }
}

const count = (v, max) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : null
}
const moment = (v) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null)

// The offers and codes (Arena → Website → Offers): see lib/offers.js.
function checkOffers(raw, catalog) {
  const known = new Set(catalog.products.map((p) => p.slug))
  const slugs = (v) => [...new Set(Array.isArray(v) ? v : [])].filter((s) => known.has(s))
  const out = []
  for (const o of (Array.isArray(raw) ? raw : []).slice(0, 200)) {
    const id = text(o?.id, 40)
    if (!/^[a-z0-9]{1,40}$/i.test(id) || !OFFER_TYPES.includes(o.type)) throw new SyncError('An offer is not right')
    const code = normalizeCode(o.code) || null
    const base = { id, type: o.type, name: both(o.name, 120), startsAt: moment(o.startsAt), endsAt: moment(o.endsAt) }
    if (o.type === 'BUNDLE') {
      const groups = (Array.isArray(o.groups) ? o.groups : []).slice(0, 5).map((g) => ({ quantity: count(g?.quantity, 20), products: slugs(g?.products) }))
      // A bundle whose pieces aren't on the website (any more) can't be bought.
      if (!groups.length || groups.some((g) => !g.quantity || !g.products.length)) continue
      out.push({ ...base, code: null, price: money(o.price, `Offer ${base.name.en}`), groups })
      continue
    }
    const products = slugs(o.products)
    if (Array.isArray(o.products) && o.products.length && !products.length) continue
    const value = o.type === 'SHIPPING' ? null : money(o.value, `Offer ${base.name.en}`)
    if (o.type === 'PERCENT' && !(value > 0 && value <= 100)) throw new SyncError(`Offer ${base.name.en}: a percentage is from 1 to 100`)
    out.push({
      ...base, code, value, products,
      minAmount: o.minAmount ? money(o.minAmount, `Offer ${base.name.en}`) : null,
      minPieces: count(o.minPieces, 100),
      combines: o.combines === true,
      usageLimit: code ? count(o.usageLimit, 1_000_000) : null,
      once: Boolean(code && o.once === true),
    })
  }
  return out
}

// What customers wrote, once the shop chose to show it.
function checkReviews(raw, catalog) {
  const known = new Set(catalog.products.map((p) => p.slug))
  return (Array.isArray(raw) ? raw : []).slice(0, 1000)
    .filter((r) => known.has(r?.slug) && Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5 && text(r.text))
    .map((r) => ({ slug: r.slug, name: text(r.name, 80), stars: r.stars, text: text(r.text, 1000), bought: r.bought === true }))
}

function checkSite(raw, used, catalog) {
  if (!isObj(raw)) throw new SyncError('The shop details are missing')
  const policies = {}
  for (const [key, p] of Object.entries(isObj(raw.policies) ? raw.policies : {})) {
    if (!KEY.test(key)) continue
    policies[key] = { title: both(p?.title, 80), body: lines(p?.body) }
  }
  const banners = (Array.isArray(raw.banners) ? raw.banners : []).slice(0, 6).map((b, i) => ({
    title: both(b?.title, 120),
    text: both(b?.text, 300),
    button: both(b?.button, 40),
    link: LINK.test(b?.link || '') ? b.link : 'shop',
    image: media(b?.image, used, `Banner ${i + 1}`),
  }))
  const shipping = (Array.isArray(raw.shipping) ? raw.shipping : []).slice(0, 40)
    .filter((s) => s && s.price != null && s.price !== '')
    .map((s) => ({ name: both(s.name, 60), price: money(s.price, 'Shipping') }))
  const days = Number(raw.exchangeDays)
  return {
    name: text(raw.name, 80) || 'Arena Wear',
    announcement: both(raw.announcement, 200),
    tagline: both(raw.tagline, 200),
    whatsapp: String(raw.whatsapp || '').replace(/\D/g, '').slice(0, 15),
    // Where InstaPay customers send their money (an InstaPay address or
    // number). Empty: InstaPay isn't offered at checkout.
    instapay: text(raw.instapay, 80),
    phone: text(raw.phone, 40),
    hours: both(raw.hours, 120),
    store: { name: both(raw.store?.name, 80), address: both(raw.store?.address, 300) },
    delivery: both(raw.delivery, 80),
    exchangeDays: Number.isInteger(days) && days >= 0 && days <= 365 ? days : 14,
    socials: {
      instagram: /^https:\/\//.test(raw.socials?.instagram || '') ? raw.socials.instagram.slice(0, 300) : null,
      facebook: /^https:\/\//.test(raw.socials?.facebook || '') ? raw.socials.facebook.slice(0, 300) : null,
      tiktok: /^https:\/\//.test(raw.socials?.tiktok || '') ? raw.socials.tiktok.slice(0, 300) : null,
    },
    about: lines(raw.about),
    policies,
    banners,
    shipping,
    offers: checkOffers(raw.offers, catalog),
    reviews: checkReviews(raw.reviews, catalog),
    // Open to everyone, Google included. Until Arena says so (Website →
    // Connection), search engines are asked to stay away.
    open: raw.open === true,
    // The Meta (Facebook and Instagram) Pixel's ID: digits only.
    metaPixel: /^\d{5,20}$/.test(String(raw.metaPixel ?? '')) ? String(raw.metaPixel) : null,
  }
}

// The whole message from Arena, checked. Returns the catalog, the shop
// details, and the photo names they use.
export function checkPayload(body) {
  if (!isObj(body)) throw new SyncError('Expected a JSON object')
  const used = new Set()
  const catalog = checkCatalog(body.catalog, used)
  const site = checkSite(body.site, used, catalog)
  return { catalog, site, media: [...used] }
}
