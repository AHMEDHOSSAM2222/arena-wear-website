import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getCatalog } from '../lib/source.js'
import {
  parseFilters, filtersToQuery, filterProducts, sortProducts, facetsOf, sortSizes,
  productBySlug, stockOf, isInStock, defaultColor, discountPercent, relatedProducts, cartDetails, newArrivals,
} from '../lib/catalog.js'

const catalog = getCatalog()
const slugs = (list) => list.map((p) => p.slug)

test('the sample catalog is well formed: unique slugs and SKUs, every variant a listed colour and size', () => {
  const allSlugs = slugs(catalog.products)
  assert.equal(new Set(allSlugs).size, allSlugs.length)
  const skus = catalog.products.flatMap((p) => p.variants.map((v) => v.sku))
  assert.equal(new Set(skus).size, skus.length)
  for (const p of catalog.products) {
    assert.ok(catalog.collections.some((c) => c.slug === p.collection), `${p.slug} collection`)
    for (const v of p.variants) {
      assert.ok(p.colors.includes(v.color) && p.sizes.includes(v.size), v.sku)
      assert.ok(catalog.colors[v.color], `${v.sku} colour in the palette`)
      assert.ok(Number.isInteger(v.stock) && v.stock >= 0, `${v.sku} stock`)
    }
    assert.ok(p.name.en && p.name.ar && p.description.en && p.description.ar, `${p.slug} in both languages`)
  }
})

test('filters come from the address and go back into it', () => {
  const f = parseFilters({ collection: 'hoodies', size: 'm,L', color: 'Black', min: '1000', max: 'x', stock: '1', q: ' hoodie ', sort: 'price-asc' })
  assert.deepEqual(f, { collection: 'hoodies', sizes: ['M', 'L'], colors: ['black'], min: 1000, max: null, inStock: true, q: 'hoodie', sort: 'price-asc' })
  assert.equal(filtersToQuery(f), 'collection=hoodies&size=M%2CL&color=black&min=1000&stock=1&q=hoodie&sort=price-asc')
  assert.equal(parseFilters({ sort: 'nonsense' }).sort, 'featured')
  assert.equal(filtersToQuery(parseFilters({})), '')
  // URLSearchParams works too (the browser side).
  assert.deepEqual(parseFilters(new URLSearchParams('size=S&size=XL')).sizes, ['S', 'XL'])
})

test('collection, price and search filters', () => {
  assert.deepEqual(slugs(filterProducts(catalog, parseFilters({ collection: 'jackets' }))), ['varsity-jacket', 'windbreaker'])
  const cheap = filterProducts(catalog, parseFilters({ max: '999' }))
  assert.ok(cheap.length > 0 && cheap.every((p) => p.price <= 999))
  // Search in English and Arabic, whichever way the Arabic is spelled.
  assert.deepEqual(slugs(filterProducts(catalog, parseFilters({ q: 'zip' }))), ['zip-hoodie'])
  assert.equal(filterProducts(catalog, parseFilters({ q: 'هودي' })).length, 3)
  assert.equal(filterProducts(catalog, parseFilters({ q: 'هودى' })).length, 3, 'alef maqsura typed for ya')
  assert.ok(filterProducts(catalog, parseFilters({ q: 'sand' })).every((p) => p.colors.includes('sand')))
})

test('a size and colour filter means a piece in that size and colour (in stock when asked)', () => {
  const both = filterProducts(catalog, parseFilters({ size: 'M', color: 'sand' }))
  assert.ok(both.length > 0)
  for (const p of both) assert.ok(p.variants.some((v) => v.size === 'M' && v.color === 'sand'))
  const inStock = filterProducts(catalog, parseFilters({ size: 'M', color: 'sand', stock: '1' }))
  for (const p of inStock) assert.ok(stockOf(p, 'sand', 'M') > 0, p.slug)
  // The tote is sold out in black.
  const tote = productBySlug(catalog, 'canvas-tote')
  assert.equal(stockOf(tote, 'black', 'One size'), 0)
  assert.ok(!slugs(filterProducts(catalog, parseFilters({ color: 'black', stock: '1', collection: 'accessories' }))).includes('canvas-tote'))
})

test('sorting, with sold-out products last', () => {
  const asc = sortProducts(catalog.products.filter(isInStock), 'price-asc')
  assert.deepEqual(asc.map((p) => p.price), [...asc.map((p) => p.price)].sort((a, b) => a - b))
  const soldOut = { ...catalog.products[0], slug: 'gone', price: 1, variants: catalog.products[0].variants.map((v) => ({ ...v, stock: 0 })) }
  assert.equal(sortProducts([soldOut, ...catalog.products], 'price-asc').at(-1).slug, 'gone')
  const newest = newArrivals(catalog)
  assert.ok(newest.every((p) => p.isNew))
  assert.deepEqual(newest.map((p) => p.createdAt), [...newest.map((p) => p.createdAt)].sort().reverse())
})

test('facets, sizes in shop order, sale and default colour', () => {
  assert.deepEqual(sortSizes(['XL', 'S', 'One size', 'M']), ['S', 'M', 'XL', 'One size'])
  const facets = facetsOf(catalog)
  assert.deepEqual(facets.sizes, ['S', 'M', 'L', 'XL', 'XXL', 'ONE SIZE'])
  assert.equal(facets.collections.reduce((n, c) => n + c.count, 0), catalog.products.length)
  assert.equal(discountPercent(productBySlug(catalog, 'oversized-tee')), 11)
  assert.equal(discountPercent(productBySlug(catalog, 'core-hoodie')), 0)
  const tote = productBySlug(catalog, 'canvas-tote')
  assert.equal(defaultColor(tote), 'sand', 'opens on a colour that can be bought')
})

test('related products and cart details', () => {
  const hoodie = productBySlug(catalog, 'core-hoodie')
  const related = relatedProducts(catalog, hoodie, 4)
  assert.equal(related.length, 4)
  assert.ok(!related.includes(hoodie))
  assert.equal(related[0].collection, 'hoodies', 'same collection first')
  const sku = hoodie.variants[0].sku
  const details = cartDetails(catalog, [sku, 'NOPE'], 'ar')
  assert.equal(details[sku].name, 'هودي كور')
  assert.equal(details[sku].price, 1450)
  assert.equal(details.NOPE, undefined)
})
