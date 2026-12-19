import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { filterProducts, parseFilters, facetsOf } from '../lib/catalog.js'

process.env.STORAGE_DIR = fileURLToPath(new URL('../shopify-preview/', import.meta.url))
const { getCatalog, getSite, canOrder, isHidden } = await import('../lib/source.js')
const catalog = getCatalog()
const originals = JSON.parse(fs.readFileSync(new URL('../shopify-preview/products-original.json', import.meta.url)))

test('Shopify preview keeps every handle and variant without opening checkout', () => {
  assert.equal(getSite().preview, true)
  assert.equal(canOrder(), false)
  assert.equal(isHidden(), true)
  assert.equal(catalog.products.length, originals.products.length)
  for (const source of originals.products) {
    const product = catalog.products.find(p => p.slug === source.handle)
    assert.equal(product.variants.length, source.variants.length)
    for (const v of source.variants) {
      const saved = product.variants.find(x => x.shopifyId === String(v.id))
      assert.equal(saved.price, Number(v.price))
      assert.equal(saved.sourceSku, v.sku)
      assert.equal(saved.stock > 0, v.available)
    }
    for (const photo of Object.values(product.photos).flat()) {
      assert.ok(fs.existsSync(process.env.STORAGE_DIR + photo))
    }
  }
})

test('collection totals match product filters for overlapping collections', () => {
  for (const c of facetsOf(catalog).collections) {
    const products = filterProducts(catalog, { ...parseFilters({}), collection: c.slug })
    assert.equal(products.length, c.count)
    assert.ok(products.length > 0)
    assert.equal(new Set(products.map(p => p.slug)).size, products.length)
  }
})
