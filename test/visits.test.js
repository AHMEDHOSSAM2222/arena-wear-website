import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-visits-'))
process.env.STORAGE_DIR = dir
const { recordVisit, recordOrder, visitsSince, sourceOf, deviceOf, isBot } = await import('../lib/visits.js')
const { saveCheckout, finishCheckout, unfinishedCheckouts } = await import('../lib/checkouts.js')
const { saveReview, reviewsForArena, removeReviews, ReviewError } = await import('../lib/reviews.js')
const { checkPayload } = await import('../lib/sync.js')
const { fromLink } = await import('../lib/cart.js')
after(() => fs.rmSync(dir, { recursive: true, force: true }))

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const id = (c) => c.repeat(24)
const catalog = {
  colors: { black: { name: { en: 'Black', ar: 'أسود' }, hex: '#111111' } }, collections: [],
  products: [{ slug: 'core-hoodie', name: { en: 'Core Hoodie', ar: 'هودي كور' }, price: 1450, variants: [{ sku: 'H-BLK-M', color: 'black', size: 'M', price: 1450, stock: 2 }] }],
}
const site = { shipping: [{ name: { en: 'Cairo', ar: 'القاهرة' }, price: 55 }], offers: [] }

test('where a visit came from', () => {
  const from = (o) => sourceOf({ agent: PHONE, host: 'arenaweareg.com', ...o })
  assert.equal(from({}), 'Direct')
  assert.equal(from({ agent: `${PHONE} Instagram 350.0`, referrer: 'https://www.google.com/' }), 'Instagram')
  assert.equal(from({ agent: `${PHONE} [FBAN/FBIOS;FBAV/480.0]` }), 'Facebook')
  assert.equal(from({ query: '?utm_source=ig&utm_campaign=winter' }), 'Instagram')
  assert.equal(from({ query: '?utm_source=Newsletter' }), 'newsletter')
  assert.equal(from({ referrer: 'https://www.google.com.eg/' }), 'Google')
  assert.equal(from({ referrer: 'https://l.facebook.com/x', query: '?fbclid=1' }), 'Facebook')
  assert.equal(from({ referrer: 'https://www.arenaweareg.com/en' }), 'Direct', 'its own pages')
  assert.equal(from({ referrer: 'https://blog.example/post' }), 'blog.example')
  assert.deepEqual([deviceOf(PHONE), deviceOf(PC), deviceOf('Mozilla/5.0 (iPad; CPU OS 17)'), deviceOf('Mozilla/5.0 (Linux; Android 14; SM-X200) Safari')], ['phone', 'computer', 'tablet', 'tablet'])
  assert.deepEqual([isBot(PHONE), isBot(''), isBot('Googlebot/2.1'), isBot('facebookexternalhit/1.1'), isBot('HeadlessChrome/140')], [false, true, true, true, true])
})

test('events become visits: what was seen, the bag, the checkout, the order', () => {
  const t = Date.parse('2027-01-05T23:50:00Z') // over midnight
  const slugOf = (sku) => (sku === 'H-BLK-M' ? 'core-hoodie' : null)
  const say = (body, now, agent = PHONE) => recordVisit({ s: id('a'), v: id('b'), ...body }, { agent, now, slugOf, host: 'x' })
  assert.ok(say({ e: 'p', path: '/ar', first: true, query: '?utm_source=tiktok&utm_campaign=Winter%20sale' }, t))
  assert.ok(say({ e: 'p', path: '/ar/products/core-hoodie' }, t + 60_000))
  assert.ok(say({ e: 'p', path: '/ar/products/core-hoodie' }, t + 120_000))
  assert.ok(say({ e: 'a', sku: 'H-BLK-M' }, t + 15 * 60_000))
  assert.ok(say({ e: 'c' }, t + 16 * 60_000))
  assert.ok(recordOrder({ s: id('a'), v: id('b') }, 'W-10001', t + 17 * 60_000))
  assert.equal(say({ e: 'a', sku: 'NOPE' }, t), false)
  assert.equal(say({ e: 'x' }, t), false)
  assert.equal(say({ e: 'p', s: '../../etc' }, t), false)
  assert.equal(say({ e: 'p', path: '/en' }, t, 'Googlebot/2.1'), false)
  const { visits, more } = visitsSince(null)
  assert.equal(more, false)
  assert.deepEqual(visits, [{
    id: id('a'), visitor: id('b'), startedAt: '2027-01-05T23:50:00.000Z', lastAt: '2027-01-06T00:07:00.000Z',
    source: 'TikTok', campaign: 'Winter sale', device: 'phone', lang: 'ar',
    pages: 3, viewed: ['core-hoodie'], added: ['core-hoodie'], inBag: true, atCheckout: true, order: 'W-10001',
  }])
  assert.equal(visitsSince('2027-01-06T00:07:00.000Z').visits.length, 1, 'the last one again: nothing is missed')
  assert.equal(visitsSince('2027-01-06T00:07:00.001Z').visits.length, 0)
  // Half a line (the power went out) is skipped.
  fs.appendFileSync(path.join(dir, 'visits', '2027-01-06.jsonl'), '{"t":17')
  assert.equal(visitsSince(null).visits.length, 1)
})

test('the files of two months ago go', () => {
  fs.writeFileSync(path.join(dir, 'visits', '2026-10-01.jsonl'), '')
  recordVisit({ s: id('c'), v: id('d'), e: 'p', path: '/en', first: true }, { agent: PC, now: Date.parse('2027-01-08T10:00:00Z') })
  assert.deepEqual(fs.readdirSync(path.join(dir, 'visits')).sort(), ['2027-01-05.jsonl', '2027-01-06.jsonl', '2027-01-08.jsonl'])
})

test('a checkout is kept once there is a number, collected after half an hour, and gone with its order', () => {
  const at = (iso) => new Date(iso)
  const input = { id: id('1'), name: ' Mona ', phone: '', governorate: 'Cairo', items: [{ sku: 'H-BLK-M', quantity: 2 }, { sku: 'GONE', quantity: 1 }] }
  assert.equal(saveCheckout(catalog, site, input), null, 'no number yet')
  const first = saveCheckout(catalog, site, { ...input, phone: '+20 100 123 4567' }, at('2027-01-05T10:00:00Z'))
  assert.deepEqual([first.phone, first.name, first.governorate, first.total, first.items.length], ['01001234567', 'Mona', 'Cairo', 2900, 1])
  saveCheckout(catalog, site, { ...input, phone: '01001234567', governorate: 'Mars' }, at('2027-01-05T10:05:00Z'))
  const now = (iso) => Date.parse(iso)
  assert.deepEqual(unfinishedCheckouts(null, 200, now('2027-01-05T10:20:00Z')), [], 'they may still be writing')
  const [one] = unfinishedCheckouts(null, 200, now('2027-01-05T10:35:00Z'))
  assert.deepEqual([one.startedAt, one.changedAt, one.governorate], ['2027-01-05T10:00:00.000Z', '2027-01-05T10:05:00.000Z', null])
  assert.deepEqual(unfinishedCheckouts(one.changedAt, 200, now('2027-01-05T11:00:00Z')), [], 'only once')
  finishCheckout(id('1'))
  assert.deepEqual(unfinishedCheckouts(null, 200, now('2027-01-05T11:00:00Z')), [])
  finishCheckout('../orders/W-10001')
  saveCheckout(catalog, site, { ...input, id: id('2'), phone: '01001234567' }, at('2026-11-01T10:00:00Z'))
  assert.deepEqual(unfinishedCheckouts(null, 200, now('2027-01-05T11:00:00Z')), [], 'a month old: it goes')
  assert.deepEqual(fs.readdirSync(path.join(dir, 'checkouts')), [])
})

test('the bag in the message\'s link', () => {
  assert.deepEqual(fromLink('H-BLK-M:2,AW:x:1'), [{ sku: 'H-BLK-M', quantity: 2 }, { sku: 'AW:x', quantity: 1 }])
  assert.deepEqual(fromLink(null), [])
  assert.deepEqual(fromLink(',,:2,SKU'), [])
})

test('a review waits for Arena, and only shows when Arena sends it back', () => {
  assert.throws(() => saveReview(catalog, { slug: 'core-hoodie', stars: 6, name: 'M', text: '', phone: '12' }), (e) => {
    assert.ok(e instanceof ReviewError)
    return ['name', 'phone', 'stars', 'text'].every((k) => e.errors[k])
  })
  const r = saveReview(catalog, { slug: 'core-hoodie', stars: 4, name: 'Mona', text: 'خامة حلوة\nوتقيلة', lang: 'ar', phone: '01001234567' })
  assert.deepEqual(reviewsForArena().map((x) => [x.id, x.stars, x.text, x.phone]), [[r.id, 4, 'خامة حلوة\nوتقيلة', '01001234567']])
  assert.equal(removeReviews([r.id, '../site']), 1)
  assert.deepEqual(reviewsForArena(), [])
  const shown = checkPayload({ catalog, site: { reviews: [{ slug: 'core-hoodie', name: 'Mona', stars: 4, text: 'حلو', bought: true, phone: '01001234567' }, { slug: 'gone', stars: 5, text: 'x' }] } }).site.reviews
  assert.deepEqual(shown, [{ slug: 'core-hoodie', name: 'Mona', stars: 4, text: 'حلو', bought: true }], 'never the number')
})
