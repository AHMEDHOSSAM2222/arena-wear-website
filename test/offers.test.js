import { test } from 'node:test'
import assert from 'node:assert/strict'
import { priceBag, automaticOffers, offerByCode, offersFor, normalizeCode } from '../lib/offers.js'
import { checkPayload } from '../lib/sync.js'

const name = (en) => ({ en, ar: en })
const pair = { id: 'a1', type: 'BUNDLE', name: name('2 jackets for 1,070'), price: 1070, groups: [{ quantity: 2, products: ['jacket'] }] }
const mixed = { id: 'a2', type: 'BUNDLE', name: name('Shirt + jacket 980'), price: 980, groups: [{ quantity: 1, products: ['shirt'] }, { quantity: 1, products: ['jacket'] }] }
const shipTwo = { id: 'a3', type: 'SHIPPING', name: name('Free shipping on 2 pieces'), minPieces: 2 }
const hundred = { id: 'a4', type: 'AMOUNT', name: name('100 off'), code: 'WELCOME', value: 100, minAmount: 500, once: true }
const all = [pair, mixed, shipTwo]
const line = (slug, price, quantity = 1) => ({ sku: `${slug}-${price}`, slug, price, quantity })
const jacket = (n) => line('jacket', 600, n)
const shirt = (n) => line('shirt', 500, n)

test('a price for two of the same, and for one of each', () => {
  assert.equal(priceBag([jacket(1)], all).discount, 0)
  const two = priceBag([jacket(2)], all)
  assert.deepEqual([two.subtotal, two.discount, two.total], [1200, 130, 1070])
  assert.deepEqual(two.discounts, [{ id: 'a1', name: pair.name, code: null, amount: 130 }])
  assert.equal(priceBag([jacket(3)], all).total, 1670, 'the third is full price')
  assert.equal(priceBag([jacket(4)], all).total, 2140, 'twice over')
  assert.equal(priceBag([jacket(1), shirt(1)], all).total, 980)
})

test('the mix of bundles that saves the most', () => {
  // 2 + 2: the pair saves 130, two mixed ones 240.
  const bag = priceBag([jacket(2), shirt(2)], all)
  assert.equal(bag.discount, 240)
  assert.deepEqual(bag.discounts.map((d) => [d.id, d.amount]), [['a2', 240]])
  // 3 jackets + 1 shirt: one of each.
  assert.equal(priceBag([jacket(3), shirt(1)], all).discount, 250)
})

test('a bundle takes the dearest pieces, and never one that costs more', () => {
  const cheap = { ...pair, price: 1000 }
  const bag = priceBag([line('jacket', 400), line('jacket', 700), line('jacket', 600)], [cheap])
  assert.equal(bag.discount, 300, '700 + 600 for 1,000')
  assert.equal(priceBag([line('jacket', 400, 2)], [cheap]).discount, 0, '800 is already less than 1,000')
})

test('a big bag is priced quickly', () => {
  const started = Date.now()
  const many = Array.from({ length: 6 }, (_, i) => ({ id: `m${i}`, type: 'BUNDLE', name: name(`m${i}`), price: 900 + i, groups: [{ quantity: 2, products: ['jacket', 'shirt'] }] }))
  const bag = priceBag([jacket(20), shirt(20), line('shirt', 550, 20)], [...all, ...many])
  assert.ok(bag.discount > 0)
  assert.ok(Date.now() - started < 1500, `took ${Date.now() - started} ms`)
})

test('a code: counted, still short, for other pieces, or beaten by the offers', () => {
  const pricey = [line('hoodie', 900)]
  assert.deepEqual(priceBag(pricey, all, hundred).code, { state: 'applied' })
  assert.equal(priceBag(pricey, all, hundred).total, 800)
  assert.deepEqual(priceBag([line('tee', 400)], all, hundred).code, { state: 'needs', why: 'amount', amount: 100 })
  assert.deepEqual(priceBag(pricey, all, { ...hundred, products: ['tee'] }).code, { state: 'needs', why: 'products' })
  const beaten = priceBag([jacket(2)], all, hundred)
  assert.deepEqual([beaten.discount, beaten.code.state], [130, 'better'], 'the better of the two, not both')
  const both = priceBag([jacket(2)], all, { ...hundred, combines: true })
  assert.deepEqual([both.discount, both.total, both.code.state], [230, 970, 'applied'])
  const half = priceBag([jacket(2)], all, { ...hundred, type: 'PERCENT', value: 50 })
  assert.deepEqual([half.discount, half.code.state], [600, 'applied'], 'the code alone takes off more')
})

test('percentages come to whole pounds, and nothing goes below zero', () => {
  const ten = { id: 'p', type: 'PERCENT', name: name('10%'), value: 10 }
  assert.equal(priceBag([line('tee', 655)], [ten]).discount, 66)
  assert.equal(priceBag([line('tee', 50)], [{ ...hundred, code: null, minAmount: null }]).total, 0)
})

test('free shipping: by pieces, by amount after the discounts, by code', () => {
  assert.equal(priceBag([jacket(1)], all).freeShipping, null)
  assert.deepEqual(priceBag([jacket(1)], all).shippingNeeds, { why: 'pieces', pieces: 1, have: 1, of: 2 })
  assert.equal(priceBag([jacket(2)], all).freeShipping.id, 'a3')
  assert.equal(priceBag([jacket(2)], all).shippingNeeds, null)
  const over = { id: 's', type: 'SHIPPING', name: name('Over 1,100'), minAmount: 1100 }
  assert.deepEqual(priceBag([jacket(2)], [pair, over]).shippingNeeds, { why: 'amount', amount: 30, have: 1070, of: 1100 })
  const code = { ...over, minAmount: null, code: 'SHIP' }
  assert.deepEqual([priceBag([jacket(1)], [], code).freeShipping.code, priceBag([jacket(1)], [], code).code.state], ['SHIP', 'applied'])
})

test('when an offer runs, and finding a code however it is typed', () => {
  const now = Date.parse('2027-01-10T12:00:00Z')
  const offers = [
    { ...pair, startsAt: '2027-01-11T00:00:00Z' },
    { ...mixed, endsAt: '2027-01-10T12:00:00Z' },
    { ...shipTwo, startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-02-01T00:00:00Z' },
    { ...hundred, endsAt: '2027-02-01T00:00:00Z' },
  ]
  assert.deepEqual(automaticOffers(offers, now).map((o) => o.id), ['a3'])
  assert.equal(offerByCode(offers, ' wel come ', now).id, 'a4')
  assert.equal(offerByCode(offers, 'welcome', now + 60 * 86400000), null)
  assert.equal(offerByCode(offers, '', now), null)
  assert.equal(normalizeCode('we lcome'), 'WELCOME')
  assert.deepEqual(offersFor(all, 'shirt').map((o) => o.id), ['a2', 'a3'])
})

test('what Arena sends is checked: offers for pieces not on the website are left out', () => {
  const catalog = { colors: { black: { name: { en: 'Black' }, hex: '#111111' } }, collections: [], products: ['jacket', 'shirt'].map((slug) => ({ slug, name: { en: slug }, variants: [{ sku: slug, color: 'black', size: 'M', price: 600, stock: 1 }] })) }
  const send = (offers) => checkPayload({ catalog, site: { offers } }).site.offers
  const [bundle, code] = send([pair, { ...mixed, groups: [{ quantity: 1, products: ['gone'] }, { quantity: 1, products: ['jacket'] }] }, { ...hundred, code: 'welcome', products: ['shirt', 'gone'], usageLimit: 50 }])
  assert.deepEqual(bundle.groups, [{ quantity: 2, products: ['jacket'] }])
  assert.deepEqual([code.code, code.products, code.usageLimit, code.once, code.combines], ['WELCOME', ['shirt'], 50, true, false])
  assert.equal(send([{ ...hundred, products: ['gone'] }]).length, 0, 'not turned into an offer on everything')
  assert.deepEqual(checkPayload({ catalog, site: {} }).site.offers, [], 'an older Arena sends none')
  assert.throws(() => send([{ ...hundred, type: 'PERCENT', value: 120 }]), /1 to 100/)
  assert.throws(() => send([{ ...hundred, id: '../x' }]), /not right/)
})
