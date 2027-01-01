// Which ad an order came from: read from the link, kept a week, sent with the order.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-ads-'))
process.env.STORAGE_DIR = dir
after(() => fs.rmSync(dir, { recursive: true, force: true }))

const { adIn, adCookie, adOf, AD_COOKIE } = await import('../lib/ads.js')
const { placeOrder, ordersForArena, publicOrder } = await import('../lib/orders.js')

const DAY = 24 * 60 * 60 * 1000
const link = (q) => adIn(new URLSearchParams(q))
const request = (value) => ({ cookies: { get: (name) => (name === AD_COOKIE && value !== undefined ? { value } : undefined) } })

test('only an ad\'s link is an ad', () => {
  assert.deepEqual(link('utm_source=facebook&utm_medium=paid&utm_campaign=120200000000000001&fbclid=Iw1'), { campaign: '120200000000000001', source: 'facebook' })
  assert.deepEqual(link('utm_source=ig&utm_medium=Paid_Social&utm_campaign=Jackets'), { campaign: 'Jackets', source: 'ig' })
  assert.deepEqual(link('gclid=abc'), { campaign: null, source: 'google' })
  assert.deepEqual(link('ttclid=abc&utm_campaign=7'), { campaign: '7', source: 'tiktok' })
  assert.deepEqual(link('utm_medium=paid&utm_campaign={{campaign.id}}'), { campaign: null, source: null })
  // The link in the Instagram profile, a post shared on Facebook, an e-mail, and no link at all.
  for (const q of ['utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=Iw2', 'fbclid=Iw3', 'utm_medium=email&utm_campaign=sale', '']) assert.equal(link(q), null, q)
})

test('kept for a week, and read back as it was', () => {
  const now = Date.parse('2027-01-10T12:00:00Z')
  const ad = { campaign: 'جواكت & co=1', source: 'facebook' }
  const value = adCookie(ad, now)
  assert.deepEqual(adOf(request(value), now + 6 * DAY), { at: '2027-01-10T12:00:00.000Z', ...ad })
  assert.equal(adOf(request(value), now + 7 * DAY + 1), null)
  assert.deepEqual(adOf(request(adCookie({ campaign: null, source: 'google' }, now)), now), { at: '2027-01-10T12:00:00.000Z', campaign: null, source: 'google' })
  for (const bad of [undefined, '', 'at=x&c=1', `at=${now + DAY}&c=1`, 'at=-5&c=1']) assert.equal(adOf(request(bad), now), null, String(bad))
})

test('goes to Arena with the order, and not to the customer', async () => {
  const fromAd = { at: '2027-01-10T12:00:00.000Z', campaign: '120', source: 'facebook' }
  const order = await placeOrder({
    lang: 'en', customer: { name: 'Mona', phone: '01001234567', governorate: 'Cairo' }, items: [], subtotal: 0, shipping: 0, total: 0, payment: { method: 'COD' }, fromAd,
  })
  assert.deepEqual(ordersForArena()[0].fromAd, fromAd)
  assert.equal('fromAd' in publicOrder(order), false)
})
