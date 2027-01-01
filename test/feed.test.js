import { test } from 'node:test'
import assert from 'node:assert/strict'
import { metaFeed, feedItems } from '../lib/feed.js'
import { contentsOf } from '../lib/pixel.js'

const catalog = {
  colors: { black: { name: { en: 'Black', ar: 'أسود' } }, sand: { name: { en: 'Sand', ar: 'رملي' } } },
  products: [{
    slug: 'core-hoodie', name: { en: 'Core <Hoodie> & more', ar: 'هودي كور' }, description: { en: 'Warm\n\nand heavy', ar: '' }, price: 1450, compareAtPrice: 1500,
    photos: { black: ['/media/a.jpg', '/media/b.webp'] },
    variants: [
      { sku: 'H-BLK-M', color: 'black', size: 'M', price: 1450, stock: 2 },
      { sku: 'H-BLK-XXL', color: 'black', size: 'XXL', price: 1550, stock: 0 },
      { sku: 'H-SND-M', color: 'sand', size: 'M', price: 1450, stock: 5 },
    ],
  }],
}

test('a row per piece, with its group, price before and now, and its stock', () => {
  const items = feedItems(catalog, 'https://arena.test')
  assert.deepEqual(items.map((i) => i.id), ['H-BLK-M', 'H-BLK-XXL'], 'a colour without a photo is left out')
  const [m, xxl] = items
  assert.deepEqual([m.item_group_id, m.price, m.sale_price, m.availability, m.color, m.size], ['core-hoodie', '1500.00 EGP', '1450.00 EGP', 'in stock', 'Black', 'M'])
  assert.deepEqual([xxl.price, xxl.sale_price, xxl.availability], ['1550.00 EGP', undefined, 'out of stock'])
  assert.equal(m.link, 'https://arena.test/en/products/core-hoodie')
  assert.deepEqual(m.additional_image_link, ['https://arena.test/_next/image?url=%2Fmedia%2Fb.webp&w=1080&q=75'])
  assert.equal(feedItems(catalog, 'https://arena.test', 'ar')[0].description, 'هودي كور', 'without a description, its name')
})

test('the XML is safe whatever is in a name, and the Pixel names the same pieces', () => {
  const xml = metaFeed(catalog, { name: 'Arena Wear' }, 'https://arena.test', 'en')
  assert.match(xml, /<g:title>Core &lt;Hoodie&gt; &amp; more<\/g:title>/)
  assert.match(xml, /w=1080&amp;q=75/)
  assert.equal((xml.match(/<item>/g) || []).length, 2)
  assert.deepEqual(contentsOf([{ sku: 'H-BLK-M', quantity: 2 }], 2900).content_ids, ['H-BLK-M'])
})
