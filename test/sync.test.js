import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { checkPayload, authorized, SyncError } from '../lib/sync.js'

const PHOTO = `/media/${'a'.repeat(64)}.jpg`
const payload = () => ({
  catalog: {
    colors: { black: { name: { en: 'Black', ar: 'أسود' }, hex: '#111111' }, sand: { name: { en: 'Sand' }, hex: 'nope' } },
    collections: [{ slug: 'hoodies', name: { en: 'Hoodies', ar: 'هوديز' } }],
    sizeCharts: { tops: { name: 'Tops', columns: [{ en: 'Chest', ar: 'الصدر' }], rows: { M: [57, 99] } } },
    products: [{
      slug: 'core-hoodie', name: { en: 'Core Hoodie', ar: 'هودي كور' }, description: { en: 'Warm' },
      collection: 'hoodies', kind: 'hoodie', sizeChart: 'tops', compareAtPrice: 1600, isNew: true,
      photos: { black: [PHOTO], olive: [PHOTO] },
      variants: [
        { sku: 'AW-1-BLK-M', color: 'black', size: 'M', price: 1450, stock: 3 },
        { sku: 'AW-1-BLK-XXL', color: 'black', size: 'XXL', price: 1550, stock: -2 },
        { sku: 'AW-1-SND-M', color: 'sand', size: 'M', price: 1450, stock: 1.5 },
      ],
    }],
  },
  site: {
    name: 'Arena Wear', whatsapp: '+20 100 000 0000', exchangeDays: 14,
    banners: [{ title: { en: 'New' }, image: PHOTO, link: 'collections/hoodies' }, { title: { en: 'Bad link' }, image: PHOTO, link: 'https://evil.example' }],
    shipping: [{ name: { en: 'Cairo', ar: 'القاهرة' }, price: 60 }, { name: { en: 'Aswan' }, price: '' }],
    socials: { instagram: 'javascript:alert(1)', facebook: 'https://facebook.com/arena' },
    policies: { shipping: { title: { en: 'Shipping' }, body: { en: ['Fast'], ar: ['سريع'] } } },
  },
})

test('a good catalog is accepted and tidied', () => {
  const { catalog, site, media } = checkPayload(payload())
  const p = catalog.products[0]
  assert.equal(p.price, 1450, 'the lowest size price')
  assert.equal(p.compareAtPrice, 1600)
  assert.deepEqual(p.variants.map((v) => v.stock), [3, 0, 0], 'stock is a whole number from 0')
  assert.deepEqual(p.colors, ['black', 'sand'])
  assert.deepEqual(Object.keys(p.photos), ['black'], 'photos only for the product\'s colours')
  assert.equal(catalog.colors.sand.hex, '#999999')
  assert.equal(catalog.colors.sand.name.ar, 'Sand', 'Arabic falls back to English')
  assert.deepEqual(catalog.sizeCharts.tops.rows.M, ['57'], 'no more values than columns')
  assert.equal(site.whatsapp, '201000000000')
  assert.equal(site.banners[1].link, 'shop', 'a link outside the website is not followed')
  assert.deepEqual(site.shipping.map((s) => s.name.en), ['Cairo'], 'governorates without a price are left out')
  assert.equal(site.socials.instagram, null)
  assert.equal(site.socials.facebook, 'https://facebook.com/arena')
  assert.deepEqual(media, ['a'.repeat(64) + '.jpg'])
  assert.equal(site.open, false, 'hidden from Google until Arena opens it')
  assert.equal(site.metaPixel, null)
})

test('a product in several collections, and a size chart that is a picture', () => {
  const CHART = `/media/${'b'.repeat(64)}.png`
  const body = payload()
  body.catalog.collections.push({ slug: 'winter', name: { en: 'Winter' } }, { slug: 'men', name: { en: 'Men' } })
  body.catalog.products[0].collections = ['hoodies', 'men', 'gone', 'men']
  body.catalog.sizeCharts.tops = { name: 'Tops', columns: [], rows: {}, image: CHART }
  const { catalog, media } = checkPayload(body)
  assert.equal(catalog.products[0].collection, 'hoodies')
  assert.deepEqual(catalog.products[0].collections, ['hoodies', 'men'], 'only ones that exist, once each')
  assert.equal(catalog.sizeCharts.tops.image, CHART)
  assert.ok(media.includes(CHART.slice(7)), 'the picture has to be here before the catalog is saved')
  body.catalog.sizeCharts.tops.image = 'https://evil.example/x.png'
  assert.throws(() => checkPayload(body), SyncError)
  // An older Arena sends one collection.
  assert.deepEqual(checkPayload(payload()).catalog.products[0].collections, ['hoodies'])
})

test('opening the website and the Meta Pixel ID come from Arena', () => {
  const body = payload()
  Object.assign(body.site, { open: true, metaPixel: '1234567890123456' })
  assert.equal(checkPayload(body).site.open, true)
  assert.equal(checkPayload(body).site.metaPixel, '1234567890123456')
  Object.assign(body.site, { open: 'yes', metaPixel: "1');alert(1);('" })
  assert.equal(checkPayload(body).site.open, false, 'only true opens it')
  assert.equal(checkPayload(body).site.metaPixel, null, 'digits only')
})

test('a broken catalog is refused with a reason', () => {
  const refuse = (change, pattern) => {
    const body = payload()
    change(body)
    assert.throws(() => checkPayload(body), (e) => e instanceof SyncError && pattern.test(e.message))
  }
  refuse((b) => { b.catalog.products[0].slug = 'Bad Slug!' }, /not a usable address/)
  refuse((b) => { b.catalog.products.push({ ...b.catalog.products[0] }) }, /Two products/)
  refuse((b) => { b.catalog.products[0].variants[0].color = 'pink' }, /not in the colour list/)
  refuse((b) => { b.catalog.products[0].variants[0].price = -1 }, /0 or more/)
  refuse((b) => { b.catalog.products[0].photos.black = ['/media/../../etc/passwd'] }, /photo/)
  refuse((b) => { b.catalog.products[0].variants = [] }, /no colours and sizes/)
  refuse((b) => { b.site.banners[0].image = 'https://elsewhere.example/x.jpg' }, /photo/)
  refuse((b) => { delete b.catalog }, /catalog/)
})

test('only the right key gets in', () => {
  const key = 'k'.repeat(40)
  const req = (auth) => ({ headers: new Headers(auth ? { authorization: auth } : {}) })
  assert.equal(authorized(req(`Bearer ${key}`), key), true)
  assert.equal(authorized(req('Bearer wrong'), key), false)
  assert.equal(authorized(req(''), key), false)
  assert.equal(authorized(req(key), key), false, 'the word Bearer is needed')
  assert.throws(() => authorized(req(`Bearer ${key}`), ''), /not set up/)
  assert.throws(() => authorized(req('Bearer short'), 'short'), /not set up/, 'a short key is refused')
})

test('storage: what Arena sent is read back, and re-read when it changes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-web-'))
  process.env.STORAGE_DIR = dir
  const { readJson, writeJson, hasMedia } = await import('../lib/storage.js')
  const { getCatalog, isLive } = await import('../lib/source.js')
  assert.equal(isLive(), false)
  assert.ok(getCatalog().products.length > 0, 'the samples until Arena sends')
  writeJson('catalog.json', { colors: {}, collections: [], products: [], sizeCharts: {} })
  assert.equal(isLive(), true)
  assert.equal(getCatalog().products.length, 0)
  writeJson('catalog.json', { colors: {}, collections: [], products: [{ slug: 'x' }], sizeCharts: {} })
  assert.equal(readJson('catalog.json').products.length, 1)
  assert.equal(hasMedia('../catalog.json'), false)
  fs.rmSync(dir, { recursive: true, force: true })
  delete process.env.STORAGE_DIR
})
