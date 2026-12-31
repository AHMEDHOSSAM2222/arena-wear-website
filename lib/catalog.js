import { pick } from './i18n.js'

// The rules for showing products: plain functions over the catalog, used
// by the pages, the browser parts and the tests alike. The catalog itself
// comes from source.js. Its shape:
//
//   colors:      { black: { name: { en, ar }, hex } }   the colour palette
//   collections: [{ slug, name: { en, ar }, art }]
//   products:    [{ slug, name, description, collection, kind, fit,
//                   price, compareAtPrice, isNew, createdAt, images,
//                   colors: ['black', ...], sizes: ['S', ...],
//                   variants: [{ sku, color, size, stock }] }]
//   sizeCharts:  { tops: { columns, rows }, bottoms: { ... } }

export const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'ONE SIZE']
const sizeRank = (size) => {
  const i = SIZE_ORDER.indexOf(String(size).toUpperCase())
  return i === -1 ? SIZE_ORDER.length : i
}
export const sortSizes = (sizes) => [...sizes].sort((a, b) => sizeRank(a) - sizeRank(b))

export const productBySlug = (catalog, slug) => catalog.products.find((p) => p.slug === slug) || null
export const collectionBySlug = (catalog, slug) => catalog.collections.find((c) => c.slug === slug) || null
export const colorOf = (catalog, key) => catalog.colors[key] || { name: { en: key, ar: key }, hex: '#999999' }

export function variantOf(product, color, size) {
  return product.variants.find((v) => v.color === color && v.size === size) || null
}
export const stockOf = (product, color, size) => variantOf(product, color, size)?.stock ?? 0
export const totalStock = (product) => product.variants.reduce((n, v) => n + Math.max(0, v.stock), 0)
export const isInStock = (product) => totalStock(product) > 0
export const colorInStock = (product, color) => product.variants.some((v) => v.color === color && v.stock > 0)

// A colour's photos (from the Arena system); none means the drawing shows.
export const photosFor = (product, color) => product.photos?.[color] || []

// A piece's price: its own (sizes can differ), else the product's.
export const variantPrice = (product, variant) => Number(variant?.price ?? product.price)
export function priceRange(product) {
  const prices = product.variants.map((v) => variantPrice(product, v))
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : { min: product.price, max: product.price }
}

// The size chart a product uses: its own, or (samples) the one for its fit.
export const sizeChartOf = (catalog, product) => catalog.sizeCharts?.[product.sizeChart ?? product.fit] || null

// A collection's picture: its own photo, else its first product's.
export function collectionPicture(catalog, collection) {
  if (collection.image) return { photo: collection.image }
  const inside = catalog.products.filter((p) => (p.collections ?? [p.collection]).includes(collection.slug))
  const first = inside.find(isInStock) || inside[0]
  if (!first) return collection.art ? { art: collection.art } : null
  const color = defaultColor(first)
  const photo = photosFor(first, color)[0]
  return photo ? { photo } : { art: { kind: first.kind, color } }
}

export const isOnSale = (product) => Number(product.compareAtPrice) > Number(product.price)
export const discountPercent = (product) =>
  isOnSale(product) ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0

// The first colour that still has stock, so a product page opens on
// something that can be bought.
export const defaultColor = (product) => product.colors.find((c) => colorInStock(product, c)) || product.colors[0]

// A size counts as "only a few left" at this many pieces or fewer.
export const LOW_STOCK = 3

// --- The shop page: filters from the address, so a filtered page can be shared.

export const SORTS = ['featured', 'new', 'price-asc', 'price-desc']

const list = (value) =>
  (Array.isArray(value) ? value : String(value ?? '').split(','))
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim())
    .filter(Boolean)
const amount = (value) => {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function parseFilters(params = {}) {
  const get = (key) => (typeof params.get === 'function' ? params.getAll(key) : params[key])
  const one = (key) => {
    const v = get(key)
    return Array.isArray(v) ? v[0] : v
  }
  const sort = one('sort')
  return {
    collection: one('collection') || null,
    sizes: list(get('size')).map((s) => s.toUpperCase()),
    colors: list(get('color')).map((c) => c.toLowerCase()),
    min: amount(one('min')),
    max: amount(one('max')),
    inStock: one('stock') === '1',
    q: String(one('q') ?? '').trim(),
    sort: SORTS.includes(sort) ? sort : 'featured',
  }
}

// The address for a set of filters (only what is set).
export function filtersToQuery(filters) {
  const q = new URLSearchParams()
  if (filters.collection) q.set('collection', filters.collection)
  if (filters.sizes?.length) q.set('size', filters.sizes.join(','))
  if (filters.colors?.length) q.set('color', filters.colors.join(','))
  if (filters.min != null) q.set('min', String(filters.min))
  if (filters.max != null) q.set('max', String(filters.max))
  if (filters.inStock) q.set('stock', '1')
  if (filters.q) q.set('q', filters.q)
  if (filters.sort && filters.sort !== 'featured') q.set('sort', filters.sort)
  return q.toString()
}

// Lower case, without Arabic vowel marks, and with the Arabic letters
// people type either way made the same (alef forms, taa marbuta, alef maqsura).
const normalize = (s) => String(s ?? '').toLowerCase().normalize('NFKD')
  .replace(/[ً-ٰٟ]/g, '')
  .replace(/[آأإ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي')

// What a search can find a product by: its name, collection and colours,
// in both languages.
function searchText(catalog, product) {
  const collection = collectionBySlug(catalog, product.collection)
  return normalize([
    product.name.en, product.name.ar,
    collection?.name.en, collection?.name.ar,
    ...product.colors.flatMap((c) => [colorOf(catalog, c).name.en, colorOf(catalog, c).name.ar]),
  ].join(' '))
}

export function filterProducts(catalog, filters) {
  const words = normalize(filters.q).split(/\s+/).filter(Boolean)
  return catalog.products.filter((p) => {
    if (filters.collection && !(p.collections ?? [p.collection]).includes(filters.collection)) return false
    if (filters.min != null && p.price < filters.min) return false
    if (filters.max != null && p.price > filters.max) return false
    // A size or colour filter means: available in it (with stock when
    // "in stock only" is on).
    const usable = p.variants.filter((v) => !filters.inStock || v.stock > 0)
    if (filters.inStock && usable.length === 0) return false
    if (filters.sizes.length && !usable.some((v) => filters.sizes.includes(String(v.size).toUpperCase()))) return false
    if (filters.colors.length && !usable.some((v) => filters.colors.includes(v.color))) return false
    if (filters.sizes.length && filters.colors.length
      && !usable.some((v) => filters.sizes.includes(String(v.size).toUpperCase()) && filters.colors.includes(v.color))) return false
    if (words.length) {
      const text = searchText(catalog, p)
      if (!words.every((w) => text.includes(w))) return false
    }
    return true
  })
}

export function sortProducts(products, sort) {
  const sorted = [...products]
  if (sort === 'new') sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  else if (sort === 'price-asc') sorted.sort((a, b) => a.price - b.price)
  else if (sort === 'price-desc') sorted.sort((a, b) => b.price - a.price)
  // Sold-out products go last, whatever the order.
  return sorted.sort((a, b) => Number(isInStock(b)) - Number(isInStock(a)))
}

// The choices the filters offer: the sizes and colours that exist, and
// how many products each collection has.
export function facetsOf(catalog) {
  const sizes = new Set()
  const colors = new Set()
  const counts = {}
  for (const p of catalog.products) {
    p.sizes.forEach((s) => sizes.add(String(s).toUpperCase()))
    p.colors.forEach((c) => colors.add(c))
    for (const slug of p.collections ?? [p.collection]) counts[slug] = (counts[slug] || 0) + 1
  }
  const prices = catalog.products.map((p) => p.price)
  return {
    sizes: sortSizes([...sizes]),
    colors: Object.keys(catalog.colors).filter((c) => colors.has(c)),
    collections: catalog.collections.map((c) => ({ ...c, count: counts[c.slug] || 0 })),
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
  }
}

// Ready-made price bands for the filter.
export const PRICE_BANDS = [
  { key: 'u1000', max: 999 },
  { key: '1000-1500', min: 1000, max: 1500 },
  { key: 'o1500', min: 1501 },
]

// The products marked new; when none are, the newest ones.
export function newArrivals(catalog, count = 8) {
  const marked = catalog.products.filter((p) => p.isNew)
  return sortProducts(marked.length ? marked : catalog.products, 'new').slice(0, count)
}

export function onSale(catalog, count = 8) {
  return catalog.products.filter((p) => isOnSale(p) && isInStock(p)).slice(0, count)
}

// Others from the same collection first, then the rest.
export function relatedProducts(catalog, product, count = 4) {
  const others = catalog.products.filter((p) => p.slug !== product.slug && isInStock(p))
  return [
    ...others.filter((p) => p.collection === product.collection),
    ...others.filter((p) => p.collection !== product.collection),
  ].slice(0, count)
}

// What the cart needs to show a line: the piece, its price now, its stock.
export function cartDetails(catalog, skus, lang) {
  const out = {}
  for (const sku of skus) {
    for (const p of catalog.products) {
      const v = p.variants.find((x) => x.sku === sku)
      if (!v) continue
      out[sku] = {
        sku,
        slug: p.slug,
        name: pick(p.name, lang),
        kind: p.kind,
        print: p.print,
        image: photosFor(p, v.color)[0] || null,
        color: v.color,
        colorName: pick(colorOf(catalog, v.color).name, lang),
        colorHex: colorOf(catalog, v.color).hex,
        size: v.size,
        price: variantPrice(p, v),
        stock: Math.max(0, v.stock),
      }
    }
  }
  return out
}
