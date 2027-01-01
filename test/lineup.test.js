import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardPhoto, lineUp, pagePhotos, placeOf, wornWith } from '../lib/lineup.js'

const cut = (at = {}, width = 400) => ({ src: '/media/cut.webp', width, height: 1000, top: false, side: false, bottom: false, ...at })
const stands = { src: 'stands', cut: cut() }
const waist = { src: 'waist', cut: cut({ bottom: true }, 600) }
const shoes = { src: 'shoes', cut: cut({ bottom: true }, 340) } // whole, its shoes at the photo's edge
const legs = { src: 'legs', cut: cut({ top: true }) }
const close = { src: 'close', cut: cut({ top: true, side: true }, 800) }
const street = { src: 'street', cut: null }

const COLORS = {
  black: { name: { en: 'Black', ar: 'أسود' } }, 'GREY-1': { name: { en: 'Grey Melange', ar: 'رمادي' } }, brown: { name: { en: 'Brown', ar: 'بني' } },
}
const piece = (slug, colors = ['black'], stock = 3) => ({
  slug, kind: 'hoodie', colors, sizes: ['M'], variants: colors.map((color) => ({ sku: `${slug}-${color}`, color, size: 'M', stock })),
})
const shop = (...products) => ({ colors: COLORS, products })

test('a photo stands, rises, hangs or fills its place by where it stops', () => {
  assert.deepEqual([stands, waist, legs, close, street].map((p) => placeOf(p.cut)), ['stands', 'from-bottom', 'from-top', 'close', 'whole'])
})

test('a card shows a top from the waist up and trousers by themselves', () => {
  const photos = [close, shoes, stands, legs, waist]
  assert.equal(cardPhoto(photos).src, 'waist')
  assert.equal(cardPhoto(photos, true).src, 'legs')
  assert.equal(cardPhoto([close, shoes, stands]).src, 'stands')
  assert.equal(cardPhoto([street]).src, 'street')
  assert.equal(cardPhoto([]), null)
})

test("a piece's page opens on the whole outfit and keeps every photo once", () => {
  assert.deepEqual(pagePhotos([close, waist, street, stands]).map((p) => p.src), ['stands', 'waist', 'close', 'street'])
  assert.deepEqual(pagePhotos([]), [])
})

test('what is worn with a piece follows its colour, and has to be in stock', () => {
  const catalog = shop(piece('cardijen-polo', ['black', 'brown']), piece('woman-wide-leg-sweat-pants', ['black', 'GREY-1']))
  const [polo, pants] = catalog.products
  assert.equal(wornWith(catalog, polo, 'black').color, 'GREY-1')
  assert.equal(wornWith(catalog, polo, 'brown').color, 'black')
  assert.equal(wornWith(catalog, pants, 'GREY-1').product, polo)
  assert.equal(wornWith(catalog, pants, 'black'), null, 'the cardigan is not in this shop')
  pants.variants[1].stock = 0
  assert.equal(wornWith(catalog, polo, 'black'), null)
  assert.equal(wornWith(catalog, piece('something-new'), 'black'), null)
})

test('the row has everyone who can be bought, each photo once, the arranged ones first', async () => {
  const catalog = shop(piece('new-hoodie'), piece('sold-hoodie', ['black'], 0), piece('balloon-fit-sweatpants'), piece('half-zipper-hoodie'), piece('no-photo'))
  const photos = {
    'new-hoodie': [waist, { ...stands, src: 'n1' }], 'sold-hoodie': [{ ...stands, src: 's1' }], 'no-photo': [street],
    'balloon-fit-sweatpants': [{ ...stands, src: 'b1' }, { ...stands, src: 'z1' }], 'half-zipper-hoodie': [{ ...stands, src: 'z1' }, { ...stands, src: 'z2' }],
  }
  const row = await lineUp(catalog, catalog.products, async (p) => photos[p.slug])
  assert.deepEqual(row.slice(0, 3).map((p) => p.product.slug), ['half-zipper-hoodie', 'balloon-fit-sweatpants', 'new-hoodie'])
  assert.ok(!row.some((p) => p.product.slug === 'sold-hoodie' || p.src === 'street'))
  assert.equal(new Set(row.map((p) => p.src)).size, row.length)
})

test('with too few people there is no row', async () => {
  const catalog = shop(piece('a'), piece('b'))
  assert.deepEqual(await lineUp(catalog, catalog.products, async (p) => [{ ...stands, src: p.slug }]), [])
})
