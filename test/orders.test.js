import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-orders-'))
process.env.STORAGE_DIR = dir
const orders = await import('../lib/orders.js')
const { writeJson } = await import('../lib/storage.js')
const { getCatalog } = await import('../lib/source.js')

const catalog = {
  colors: { black: { name: { en: 'Black', ar: 'أسود' }, hex: '#111111' } },
  collections: [],
  sizeCharts: {},
  products: [{
    slug: 'core-hoodie', name: { en: 'Core Hoodie', ar: 'هودي كور' }, price: 1450, colors: ['black'], sizes: ['M', 'XXL'], photos: {},
    variants: [{ sku: 'H-BLK-M', color: 'black', size: 'M', price: 1450, stock: 2 }, { sku: 'H-BLK-XXL', color: 'black', size: 'XXL', price: 1550, stock: 1 }],
  }],
}
const site = { shipping: [{ name: { en: 'Cairo', ar: 'القاهرة' }, price: 55 }, { name: { en: 'Giza', ar: 'الجيزة' }, price: 60 }], instapay: 'arenawear@instapay' }
const good = (extra = {}) => ({
  name: 'Mona Ali', phone: '+20 100 123 4567', governorate: 'Cairo', area: 'Nasr City', address: '12 Example St, floor 3',
  paymentMethod: 'COD', items: [{ sku: 'H-BLK-M', quantity: 2 }, { sku: 'H-BLK-XXL', quantity: 1 }], lang: 'ar', ...extra,
})

before(() => { writeJson('catalog.json', catalog); writeJson('site.json', site) })
after(() => fs.rmSync(dir, { recursive: true, force: true }))

test('Egyptian mobile numbers however they are typed', () => {
  assert.equal(orders.normalizePhone('01001234567'), '01001234567')
  assert.equal(orders.normalizePhone('+20 100 123 4567'), '01001234567')
  assert.equal(orders.normalizePhone('00201001234567'), '01001234567')
  assert.equal(orders.normalizePhone('1001234567'), '01001234567')
  assert.equal(orders.normalizePhone('٠١٠٠١٢٣٤٥٦٧'), '01001234567', 'Arabic digits')
  assert.equal(orders.normalizePhone('0221234567'), null, 'a Cairo landline is not a mobile')
  assert.equal(orders.normalizePhone('0131234567'), null)
  assert.equal(orders.normalizePhone(''), null)
})

test('an order is priced from the catalog, with the governorate\'s shipping', () => {
  const priced = orders.priceOrder(catalog, site, good({ items: [{ sku: 'H-BLK-M', quantity: 2, price: 1 }, { sku: 'H-BLK-XXL', quantity: 1 }] }))
  assert.deepEqual(priced.items.map((l) => [l.sku, l.quantity, l.price, l.total]), [['H-BLK-M', 2, 1450, 2900], ['H-BLK-XXL', 1, 1550, 1550]], 'the browser\'s price is ignored')
  assert.equal(priced.subtotal, 4450)
  assert.equal(priced.shipping, 55)
  assert.equal(priced.total, 4505)
  assert.equal(priced.customer.phone, '01001234567')
  assert.equal(priced.customer.governorateAr, 'القاهرة')
  assert.equal(priced.items[0].nameAr, 'هودي كور')
  assert.equal(priced.lang, 'ar')
})

test('missing or wrong details are named, field by field', () => {
  assert.throws(() => orders.priceOrder(catalog, site, good({ name: 'M', phone: '123', governorate: 'Mars', address: '' })), (e) => {
    assert.deepEqual(Object.keys(e.extra.errors).sort(), ['address', 'governorate', 'name', 'phone'])
    return e.status === 400
  })
  assert.throws(() => orders.priceOrder(catalog, site, good({ paymentMethod: 'INSTAPAY', reference: '' })), (e) => e.extra.errors.reference === 'reference')
  assert.throws(() => orders.priceOrder(catalog, { ...site, instapay: '' }, good({ paymentMethod: 'INSTAPAY', reference: 'ABC123' })), (e) => Boolean(e.extra.errors.paymentMethod), 'no InstaPay address: no InstaPay')
  assert.throws(() => orders.priceOrder(catalog, site, good({ items: [] })), /empty/)
  assert.throws(() => orders.priceOrder(catalog, site, good({ items: [{ sku: 'H-BLK-M', quantity: 0 }] })), /line/)
  assert.throws(() => orders.priceOrder(catalog, site, good({ items: [{ sku: 'H-BLK-M', quantity: 1 }, { sku: 'H-BLK-M', quantity: 1 }] })), /twice/)
})

test('more than there is, or a changed price, is refused with what is left', () => {
  assert.throws(() => orders.priceOrder(catalog, site, good({ items: [{ sku: 'H-BLK-M', quantity: 3 }, { sku: 'GONE', quantity: 1 }] })), (e) => {
    assert.equal(e.status, 409)
    assert.deepEqual(e.extra.problems, [{ sku: 'H-BLK-M', available: 2 }, { sku: 'GONE', available: 0 }])
    return true
  })
  assert.throws(() => orders.priceOrder(catalog, site, good(), { 'H-BLK-XXL': 1 }), (e) => e.extra.problems[0].sku === 'H-BLK-XXL', 'held by another order')
  assert.throws(() => orders.priceOrder(catalog, site, good({ expectedTotal: 4000 })), (e) => e.status === 409 && e.extra.total === 4505)
  assert.equal(orders.priceOrder(catalog, site, good({ expectedTotal: 4505 })).total, 4505)
})

test('placed orders are numbered, kept, and hold their pieces until Arena counts them', async () => {
  orders.resetOrderCache()
  const first = await orders.placeOrder(orders.priceOrder(getCatalog(), site, good({ items: [{ sku: 'H-BLK-M', quantity: 1 }] })))
  const second = await orders.placeOrder(orders.priceOrder(getCatalog(), site, good({ items: [{ sku: 'H-BLK-M', quantity: 1 }], paymentMethod: 'INSTAPAY', reference: 'IP-778899' })))
  assert.equal(first.number, 'W-10001')
  assert.equal(second.number, 'W-10002')
  assert.match(first.token, /^[a-f0-9]{32}$/)
  assert.ok(fs.existsSync(path.join(dir, 'orders', 'W-10002.json')))

  // The shown stock takes them off; the third black M can't be sold.
  const shown = getCatalog().products[0].variants.find((v) => v.sku === 'H-BLK-M')
  assert.equal(shown.stock, 0)
  assert.throws(() => orders.priceOrder(getCatalog(), site, good({ items: [{ sku: 'H-BLK-M', quantity: 1 }] })), (e) => e.status === 409)

  // Kept across a restart.
  orders.resetOrderCache()
  assert.equal(orders.findOrder('W-10002').payment.reference, 'IP-778899')
  const third = await orders.placeOrder(orders.priceOrder(getCatalog(), site, good({ items: [{ sku: 'H-BLK-XXL', quantity: 1 }] })))
  assert.equal(third.number, 'W-10003')
})

test('Arena collects them, says it has them, and sends back where they stand', async () => {
  const waiting = orders.ordersForArena()
  assert.deepEqual(waiting.map((o) => o.number), ['W-10001', 'W-10002', 'W-10003'])
  assert.equal(await orders.markReceived([{ number: 'W-10001', orderNumber: 'AW-000123' }, { number: 'W-99999' }]), 1)
  assert.deepEqual(orders.ordersForArena().map((o) => o.number), ['W-10002', 'W-10003'])

  // Received after the last catalog: still held. A newer catalog counts it.
  assert.equal(orders.heldStock(new Date(Date.now() - 60000))['H-BLK-M'], 2)
  assert.equal(orders.heldStock(new Date(Date.now() + 60000))['H-BLK-M'], 1, 'only W-10002 still held')

  assert.equal(await orders.updateStatuses([{ number: 'W-10001', status: 'SHIPPED', trackingNumber: 'BOSTA-123' }, { number: 'W-10002', status: 'NONSENSE' }]), 1)
  const shipped = orders.findOrder('W-10001')
  assert.equal(shipped.status, 'SHIPPED')
  assert.equal(shipped.trackingNumber, 'BOSTA-123')
  assert.deepEqual(shipped.history.map((h) => h.status), ['SHIPPED'])

  await orders.updateStatuses([{ number: 'W-10003', status: 'CANCELLED' }])
  assert.equal(orders.heldStock()['H-BLK-XXL'], undefined, 'a cancelled order holds nothing')
})

test('a customer finds their order by number and phone, and sees no secrets', () => {
  assert.equal(orders.trackOrder('w-10001', '01001234567').number, 'W-10001')
  assert.equal(orders.trackOrder('W-10001', '01111111111'), null)
  assert.equal(orders.trackOrder('../etc/passwd', '01001234567'), null)
  const shown = orders.publicOrder(orders.findOrder('W-10001'))
  assert.equal(shown.token, undefined)
  assert.equal(shown.customer.phone, undefined)
  assert.equal(shown.customer.address, undefined)
  assert.equal(shown.status, 'SHIPPED')
})

test('a new server never reuses a number Arena already has', async () => {
  assert.equal(await orders.raiseCounter('W-10500'), true)
  assert.equal(await orders.raiseCounter('W-10100'), false, 'never lowered')
  assert.equal(await orders.raiseCounter('nonsense'), false)
  const next = await orders.placeOrder(orders.priceOrder(getCatalog(), site, good({ items: [{ sku: 'H-BLK-XXL', quantity: 1 }] })))
  assert.equal(next.number, 'W-10501')
})

test('the nightly backup holds every order, and puts back only what is missing', async () => {
  const backup = JSON.parse(JSON.stringify(orders.backupOf()))
  assert.equal(backup.kind, 'arena-website-orders')
  assert.equal(backup.last, 10501)
  assert.deepEqual(backup.orders.map((o) => o.number), ['W-10001', 'W-10002', 'W-10003', 'W-10501'])
  assert.match(backup.orders[0].token, /^[a-f0-9]{32}$/, 'with the secret, so customers\' links keep working')

  // The server is lost: a new one starts empty.
  fs.rmSync(path.join(dir, 'orders'), { recursive: true, force: true })
  orders.resetOrderCache()
  assert.equal(orders.findOrder('W-10001'), null)
  const fresh = { ...backup.orders[0], number: 'W-10002', token: 'f'.repeat(32) }
  await orders.restoreBackup({ ...backup, orders: [fresh], last: 0 })

  const result = await orders.restoreBackup({ ...backup, orders: [...backup.orders, { number: '../x', token: 'no' }] })
  assert.deepEqual(result, { added: 3, skipped: 2, last: 10501 }, 'W-10002 already there; a broken one is skipped')
  assert.equal(orders.findOrder('W-10002').token, 'f'.repeat(32), 'an order it has is never replaced')
  assert.equal(orders.findOrder('W-10001').trackingNumber, 'BOSTA-123')
  assert.equal(orders.heldStock()['H-BLK-XXL'], 1, 'restored orders hold their pieces again')
  const next = await orders.placeOrder({ items: [], customer: { name: 'Test' } })
  assert.equal(next.number, 'W-10502', 'numbers continue after the backup')
  await assert.rejects(orders.restoreBackup({ orders: [] }), (e) => e.status === 400)
})

test('offers and a code in an order: priced here, once per customer, and only so often', async () => {
  const named = (en) => ({ en, ar: en })
  const withOffers = {
    ...site,
    offers: [
      { id: 'pair', type: 'BUNDLE', name: named('2 for 2,500'), price: 2500, groups: [{ quantity: 2, products: ['core-hoodie'] }] },
      { id: 'two', type: 'SHIPPING', name: named('Free shipping on 2'), minPieces: 2 },
      { id: 'hundred', type: 'AMOUNT', name: named('100 off'), code: 'WELCOME', value: 100, minAmount: 500, once: true, usageLimit: 2 },
    ],
  }
  const one = (extra) => good({ items: [{ sku: 'H-BLK-M', quantity: 1 }], ...extra })
  const two = orders.priceOrder(catalog, withOffers, good({ items: [{ sku: 'H-BLK-M', quantity: 2 }] }))
  assert.deepEqual([two.subtotal, two.discount, two.shipping, two.total], [2900, 400, 0, 2500])
  assert.equal(two.freeShipping.id, 'two')

  const coded = orders.priceOrder(catalog, withOffers, one({ code: 'welcome', expectedTotal: 1405 }))
  assert.deepEqual([coded.discounts.map((d) => [d.code, d.amount]), coded.shipping, coded.total], [[['WELCOME', 100]], 55, 1405])
  assert.throws(() => orders.priceOrder(catalog, withOffers, one({ code: 'NOPE' })), (e) => e.extra.errors.code === 'unknown')

  const first = await orders.placeOrder(coded, withOffers.offers)
  assert.deepEqual(orders.publicOrder(first).discounts, [{ name: named('100 off'), code: 'WELCOME', amount: 100 }], 'the customer sees it, without the offer\'s id')
  await assert.rejects(orders.placeOrder(coded, withOffers.offers), (e) => e.status === 409 && e.extra.errors.code === 'used')
  const other = (phone) => orders.priceOrder(catalog, withOffers, one({ code: 'WELCOME', phone }))
  await orders.placeOrder(other('01112223334'), withOffers.offers)
  await assert.rejects(orders.placeOrder(other('01222223334'), withOffers.offers), (e) => e.extra.errors.code === 'over')
  await orders.updateStatuses([{ number: first.number, status: 'CANCELLED' }])
  assert.deepEqual(orders.codeUse('hundred', '01001234567'), { used: 1, byPhone: false }, 'a cancelled order gives the code back')
  await orders.placeOrder(coded, withOffers.offers)
})
