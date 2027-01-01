// Telling Meta about purchases from the server, against a stand-in for Meta.
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-meta-'))
process.env.STORAGE_DIR = dir
process.env.SITE_URL = 'https://shop.example'
const TOKEN = 'T'.repeat(40)
const PIXEL = '1234567890123456'

const meta = { calls: [], answer: null }
const server = http.createServer((req, res) => {
  const chunks = []
  req.on('data', (c) => chunks.push(c))
  req.on('end', () => {
    meta.calls.push({ url: req.url, body: JSON.parse(Buffer.concat(chunks).toString('utf8')) })
    const [status, data] = meta.answer || [200, { events_received: 1, messages: [], fbtrace_id: 'x' }]
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  })
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
process.env.META_API_URL = `http://127.0.0.1:${server.address().port}`

const { writeJson } = await import('../lib/storage.js')
const { KEYS, checkKeys, metaConnection, marksOf, clickMark } = await import('../lib/meta.js')
const { placeOrder, findOrder, publicOrder } = await import('../lib/orders.js')
const { purchaseEvent, sendPurchases, purchasesStatus } = await import('../lib/conversions.js')
const { purchaseOf } = await import('../lib/pixel.js')

const MINUTE = 60_000
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex')
const marks = { fbp: 'fb.1.1700000000000.123456789', fbc: 'fb.1.1700000000000.IwAR0abc', ip: '197.32.1.2', agent: 'Phone' }
const priced = (extra = {}) => ({
  lang: 'ar', customer: { name: ' منى  عادل ', phone: '01001234567', governorate: 'Kafr El-Sheikh', area: 'x', address: 'y' },
  items: [{ sku: 'A-M', quantity: 2, price: 500, total: 1000 }, { sku: 'B-L', quantity: 1, price: 850, total: 850 }],
  subtotal: 1850, shipping: 55, total: 1905, payment: { method: 'COD' }, ads: { waiting: true, ...marks }, ...extra,
})
const place = (extra) => placeOrder(priced(extra))
const adsOf = (order) => findOrder(order.number).ads
const clear = () => fs.rmSync(path.join(dir, 'orders'), { recursive: true, force: true })

before(() => { writeJson('site.json', { metaPixel: PIXEL }); writeJson(KEYS, { metaToken: TOKEN }) })
beforeEach(() => { clear(); meta.calls = []; meta.answer = null })
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }) })

test('a purchase reaches Meta once, with the Pixel\'s event ID and the same contents', async () => {
  const order = await place()
  await Promise.all([sendPurchases(), sendPurchases()])
  await sendPurchases()
  assert.equal(meta.calls.length, 1)
  const [{ url, body }] = meta.calls
  assert.equal(url, `/v27.0/${PIXEL}/events`)
  assert.equal(body.access_token, TOKEN)
  const [event] = body.data
  assert.equal(event.event_name, 'Purchase')
  assert.equal(event.event_id, order.number, 'the Pixel sends the order number too')
  assert.equal(event.event_time, Math.floor(Date.parse(order.createdAt) / 1000), 'in seconds')
  assert.equal(event.action_source, 'website')
  assert.equal(event.event_source_url, `https://shop.example/ar/order/${order.number}`, 'without the order\'s secret')
  assert.deepEqual(event.custom_data, { ...purchaseOf(publicOrder(order)), order_id: order.number })
  assert.equal(event.custom_data.value, 1905)
  assert.deepEqual(event.custom_data.contents[0], { id: 'A-M', quantity: 2, item_price: 500 })
})

test('who bought goes hashed; the browser\'s marks go as they are', () => {
  const { user_data: u } = JSON.parse(JSON.stringify(purchaseEvent({ ...priced(), number: 'W-10001', createdAt: new Date().toISOString() })))
  assert.deepEqual(u, {
    ph: [sha('201001234567')], fn: [sha('منى')], ln: [sha('عادل')], st: [sha('kafrelsheikh')], country: [sha('eg')],
    client_ip_address: '197.32.1.2', client_user_agent: 'Phone', fbp: marks.fbp, fbc: marks.fbc,
  })
  const one = JSON.parse(JSON.stringify(purchaseEvent({ ...priced({ ads: { waiting: true } }), customer: { name: 'Mona', phone: '01001234567', governorate: 'Cairo' }, number: 'W-10001', createdAt: new Date().toISOString() }))).user_data
  assert.deepEqual(Object.keys(one), ['ph', 'fn', 'st', 'country'], 'nothing empty')
})

test('once Meta has it, the browser\'s marks are deleted', async () => {
  const order = await place()
  await sendPurchases()
  assert.deepEqual(Object.keys(adsOf(order)), ['sentAt'])
  assert.equal(publicOrder(findOrder(order.number)).ads, undefined)
  const status = purchasesStatus()
  assert.deepEqual([status.on, status.sent, status.waiting, status.problem], [true, 1, 0, null])
})

test('when Meta refuses, it is tried again later, and at once after the token changes', async () => {
  const order = await place()
  const now = Date.now()
  meta.answer = [400, { error: { message: 'Error validating access token', code: 190 } }]
  await sendPurchases({ now })
  assert.equal(adsOf(order).tries, 1)
  assert.equal(adsOf(order).fbc, marks.fbc, 'kept for the next try')
  assert.deepEqual(purchasesStatus().problem, { message: 'Error validating access token', code: 190, subcode: null })
  assert.equal(purchasesStatus().waiting, 1)
  await sendPurchases({ now: now + MINUTE })
  assert.equal(meta.calls.length, 1, 'not every minute')
  await sendPurchases({ now: now + 2 * MINUTE })
  assert.equal(meta.calls.length, 2)
  meta.answer = null
  await sendPurchases({ now: now + 3 * MINUTE })
  assert.equal(meta.calls.length, 2, '4 minutes after the second')
  await sendPurchases({ now: now + 3 * MINUTE, again: true })
  assert.ok(adsOf(order).sentAt)
  assert.equal(purchasesStatus().problem, null)
})

test('an answer that took nothing, or none at all, is not a success', async () => {
  const order = await place()
  meta.answer = [200, { events_received: 0 }]
  await sendPurchases()
  assert.ok(adsOf(order).waiting)
  const url = process.env.META_API_URL
  process.env.META_API_URL = 'http://127.0.0.1:1'
  await sendPurchases({ again: true })
  process.env.META_API_URL = url
  assert.equal(adsOf(order).tries, 2)
  assert.match(adsOf(order).problem.message, /could not reach Meta/)
})

test('after 47 hours it is left: later, Meta would count the order twice', async () => {
  const order = await place()
  await sendPurchases({ now: Date.parse(order.createdAt) + 48 * 60 * MINUTE })
  assert.equal(meta.calls.length, 0)
  assert.equal(adsOf(order).waiting, undefined)
  assert.equal(adsOf(order).ip, undefined, 'nothing kept')
})

test('without a token, without a Pixel, or on the shop PC, nothing is kept or sent', async () => {
  const request = { headers: new Headers({ 'x-forwarded-for': '197.32.1.2', 'user-agent': 'Phone' }), cookies: { get: () => undefined } }
  assert.ok(marksOf(request))
  const order = await place()
  writeJson(KEYS, { metaToken: null })
  assert.equal(metaConnection(), null)
  assert.equal(marksOf(request), null)
  await sendPurchases()
  assert.equal(adsOf(order), undefined, 'what waited is forgotten')
  writeJson(KEYS, { metaToken: TOKEN })
  writeJson('site.json', { metaPixel: null })
  assert.equal(metaConnection(), null)
  writeJson('site.json', { metaPixel: PIXEL })
  process.env.SITE_URL = 'http://localhost:3000'
  assert.equal(metaConnection(), null)
  process.env.SITE_URL = 'https://shop.example'
  assert.ok(metaConnection())
  assert.equal(meta.calls.length, 0)
})

test('the marks of a browser: Meta\'s cookies, or the ad\'s link when the Pixel is blocked', () => {
  const request = (cookies, ip = '197.32.1.2, 10.0.0.1') => ({
    headers: new Headers({ 'x-forwarded-for': ip, 'user-agent': 'Phone' }),
    cookies: { get: (name) => (cookies[name] ? { value: cookies[name] } : undefined) },
  })
  assert.deepEqual(marksOf(request({ _fbp: marks.fbp, _fbc: marks.fbc })), marks)
  assert.deepEqual(marksOf(request({ 'arena-click': marks.fbc })), { ...marks, fbp: null })
  const newer = clickMark('IwNEW_x-1', marks.fbc, 1800000000000)
  assert.equal(newer, 'fb.1.1800000000000.IwNEW_x-1', 'as written in the link, capitals kept')
  assert.equal(marksOf(request({ _fbc: marks.fbc, 'arena-click': newer })).fbc, newer, 'the last ad tapped')
  const again = marks.fbc.replace('1700000000000', '1800000000000')
  assert.equal(marksOf(request({ _fbc: marks.fbc, 'arena-click': again })).fbc, marks.fbc, 'the same ad: the Pixel\'s own')
  assert.equal(clickMark('IwNEW_x-1', newer), null, 'the page opened again')
  assert.equal(marksOf(request({ _fbp: '<script>', _fbc: 'x'.repeat(900) })).fbp, null)
  assert.equal(marksOf(request({}, 'local')).ip, null)
  for (const bad of ['', null, 'a b', '"; x=1', 'x'.repeat(501)]) assert.equal(clickMark(bad), null)
})

test('the token from Arena is checked, and never among the shop\'s details', async () => {
  assert.deepEqual(checkKeys({ metaToken: TOKEN }), { metaToken: TOKEN })
  assert.deepEqual(checkKeys({ metaToken: null }), { metaToken: null })
  assert.deepEqual(checkKeys({ metaToken: 'short' }), { metaToken: null })
  for (const none of [undefined, null, 'x', []]) assert.equal(checkKeys(none), null, 'an older Arena sends none')
  const { getSite } = await import('../lib/source.js')
  assert.ok(!JSON.stringify(getSite()).includes(TOKEN))
})
