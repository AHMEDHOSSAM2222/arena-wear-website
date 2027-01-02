// The PHP website (php/), for hosting without Node: the same rules written
// again, so each question here is put to both and must get the same answer.
// Most of them are made at random, from a fixed start, so a failure can be
// repeated. Skipped where PHP isn't installed.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { priceBag } from '../lib/offers.js'
import { filterProducts, parseFilters, relatedProducts, sortProducts, cartDetails } from '../lib/catalog.js'
import { priceOrder, normalizePhone } from '../lib/orders.js'
import { formatPrice } from '../lib/format.js'
import { pickLocale } from '../lib/i18n.js'
import { shippingFee } from '../lib/shipping.js'
import { nearestPage, oldAddress } from '../lib/shopify.js'
import { checkPayload } from '../lib/sync.js'
import { deviceOf, sourceOf } from '../lib/visits.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const skip = spawnSync('php', ['-r', 'exit(PHP_VERSION_ID >= 80000 && extension_loaded("mbstring") ? 0 : 1);']).status === 0 ? false : 'PHP 8 is not installed here'

// ---------- Both versions of a rule ----------

// PHP writes an empty list and an empty set of values the same way.
const plain = (value) => JSON.parse(JSON.stringify(value ?? null), (_, v) => (v && typeof v === 'object' && !Object.keys(v).length ? [] : v))
const answerOf = (fn) => {
  try { return { value: plain(fn()) } } catch (e) {
    if (!e.status) throw e
    return { refused: e.message, status: e.status, extra: plain(e.extra || {}) }
  }
}
// questions: [what it is, PHP function, its arguments, the same in JavaScript]
function same(questions) {
  const answers = JSON.parse(execFileSync('php', [path.join(root, 'php/test/call.php')], { input: JSON.stringify(questions.map(([, name, args]) => [name, args])), maxBuffer: 1 << 28, encoding: 'utf8' }))
  questions.forEach(([what, , args, js], i) => {
    const php = plain(answers[i])
    if (php.status) php.extra ??= []
    assert.deepEqual(php, answerOf(js), `${what}: ${JSON.stringify(args).slice(0, 600)}`)
  })
}

let seed = 20270102
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n }
const one = (list) => list[rnd(list.length)]
const some = (list, most) => list.filter(() => rnd(list.length) < most)

// ---------- A shop to ask about ----------

const COLORS = { black: { name: { en: 'Black', ar: 'أسود' }, hex: '#111111' }, sand: { name: { en: 'Sand', ar: 'رملي' }, hex: '#d8c8a8' }, 'off-white': { name: { en: 'Off White', ar: 'أوف وايت' }, hex: '#f4f1ea' } }
const SHOP = [
  ['core-hoodie', 'Core Hoodie', 'هودي كور', 950, 'hoodies', 1100], ['zip-hoodie', 'Zip Hoodie', 'هودي بسوستة', 1050.5, 'hoodies'], ['wide-pants', 'Wide Leg Pants', 'بنطلون واسع', 700, 'sweatpants'],
  ['balloon-pants', 'Balloon Fit Pants', 'بنطلون بالون', 850, 'sweatpants', 990], ['polo-knit', 'Polo Knit', 'بولو تريكو', 649.99, 'tops'], ['arch-tee', 'Arch Tee', 'تيشيرت آرش', 399, 'tops'],
]
const payload = () => structuredClone({
  catalog: {
    colors: COLORS,
    collections: [{ slug: 'hoodies', name: { en: 'Hoodies', ar: 'هوديز' } }, { slug: 'sweatpants', name: { en: 'Sweatpants', ar: 'بناطيل' } }, { slug: 'tops', name: { en: 'Tops' } }],
    sizeCharts: { tops: { name: 'Tops', columns: [{ en: 'Chest', ar: 'الصدر' }], rows: { M: [57, 99] } } },
    products: SHOP.map(([slug, en, ar, price, collection, compareAtPrice], i) => ({
      slug, name: { en, ar }, description: { en: `${en} in cotton` }, collection, kind: collection === 'sweatpants' ? 'pants' : 'hoodie', sizeChart: 'tops', compareAtPrice, isNew: i % 2 === 0, photos: {},
      variants: Object.keys(COLORS).slice(0, 1 + (i % 3)).flatMap((color) => ['S', 'M', 'L', 'XL'].map((size, s) => ({ sku: `P${i}-${color}-${size}`, color, size, price: size === 'XL' ? price + 50 : price, stock: (i * 3 + s) % 6 }))),
    })),
  },
  site: { name: 'Arena Wear', whatsapp: '+20 100 000 0000', exchangeDays: 14, instapay: 'arena@instapay', shipping: [{ name: { en: 'Cairo', ar: 'القاهرة' }, price: 65 }, { name: { en: 'Giza', ar: 'الجيزة' }, price: 70.5 }], offers: [], open: true },
})
const slugs = SHOP.map(([slug]) => slug)
const shop = checkPayload(payload())
const skus = shop.catalog.products.flatMap((p) => p.variants.map((v) => v.sku))

const randomOffer = (i) => {
  const type = one(['BUNDLE', 'BUNDLE', 'PERCENT', 'AMOUNT', 'SHIPPING'])
  const offer = { id: String(i + 1), type, name: { en: `Offer ${i}`, ar: `عرض ${i}` } }
  if (rnd(3) === 0) offer.code = `CODE${i}`
  if (type === 'BUNDLE') return { ...offer, price: 500 + rnd(900) + one([0, 0.5, 0.99]), groups: Array.from({ length: 1 + rnd(2) }, () => ({ quantity: 1 + rnd(3), products: one([[], some(slugs, 4), [one(slugs)]]) })) }
  if (type === 'PERCENT') offer.value = one([5, 7, 10, 12.5, 33])
  if (type === 'AMOUNT') offer.value = one([50, 100, 99.5])
  if (rnd(2)) offer.minAmount = one([600, 1500, 2500])
  if (rnd(2)) offer.minPieces = 1 + rnd(4)
  if (type !== 'SHIPPING' && rnd(2)) offer.products = some(slugs, 3)
  if (rnd(3) === 0) offer.combines = true
  return offer
}

test('the same bag costs the same to the pound: 1,500 bags with random offers and codes', { skip }, () => {
  same(Array.from({ length: 1500 }, () => {
    const offers = Array.from({ length: rnd(5) }, (_, i) => randomOffer(i))
    const coded = offers.find((o) => o.code) || null
    const automatic = offers.filter((o) => !o.code)
    const lines = Array.from({ length: 1 + rnd(5) }, () => { const [slug, , , price] = one(SHOP); return { slug, price: one([price, price + 50]), quantity: 1 + rnd(4) } })
    return ['bag', 'priceBag', [lines, automatic, coded], () => priceBag(lines, automatic, coded)]
  }))
})

test('the same order is taken, priced or refused alike: 600 orders, right and wrong', { skip }, () => {
  const site = { ...shop.site, offers: [] }
  const questions = Array.from({ length: 600 }, () => {
    const input = {
      name: '  Omar   Ali ', phone: one(['01001234567', '٠١٠٠١٢٣٤٥٦٧', '+20 100 123 4567']), governorate: one(['Cairo', 'Giza']), area: 'Nasr City', address: '12 Street\nFloor 3', paymentMethod: 'COD', lang: one(['ar', 'en', 'xx']),
      items: some(skus, 3).map((sku) => ({ sku, quantity: 1 + rnd(3) })),
    }
    const wrong = {
      name: ['منى', 'M', '', 5], phone: ['123', null], phone2: ['', '01112345678', '5'], governorate: ['Mars'], area: ['x', ''], address: [''], notes: ['Call  after 5'], paymentMethod: ['INSTAPAY', 'CARD'], reference: ['123456', '1'],
      items: [[], 'x', null, [{ sku: 'GONE', quantity: 1 }], [{}], ...[0, 21, 1.5, '2'].map((quantity) => [{ sku: one(skus), quantity }])],
    }
    for (const field of some(Object.keys(wrong), 1)) input[field] = one(wrong[field])
    return ['order', 'priceOrder', [shop.catalog, site, input], () => priceOrder(shop.catalog, site, input)]
  })
  const taken = questions.filter(([, , , js]) => answerOf(js).value).length
  assert.ok(taken > 50 && taken < 550, `both kinds are in it (${taken} taken)`)
  same(questions)
})

test('phones, prices, shipping and languages', { skip }, () => {
  const phones = ['01001234567', '+201001234567', '00201001234567', '1001234567', '٠١٠٠١٢٣٤٥٦٧', '0221234567', '0131234567', '', null, '01001234567 x', '010-0123-4567', 1001234567]
  const amounts = [0, 5, 999, 1000, 1234567, 649.99, 1250.5, 0.1, -50]
  same([
    ...phones.map((v) => ['phone', 'normalizePhone', [v], () => normalizePhone(v)]),
    ...amounts.flatMap((n) => ['en', 'ar'].map((lang) => ['price', 'formatPrice', [n, lang], () => formatPrice(n, lang)])),
    ...amounts.flatMap((n) => [[65, 1000], [65, null], [0, 500], [70.5, 0]].map(([price, from]) => ['shipping', 'shippingFee', [n, price, from], () => shippingFee(n, price, from)])),
    ...[['ar', 'en'], [null, 'ar-EG,en;q=0.5'], [null, 'fr;q=0.9,en;q=0.3,ar;q=0.8'], ['xx', ''], [null, null], [null, 'de']].map(([cookie, acceptLanguage]) => ['language', 'pickLocale', [cookie, acceptLanguage], () => pickLocale({ cookie, acceptLanguage })]),
  ])
})

test('the shop\'s filters, search and order, "you may also like", and the bag\'s pieces', { skip }, () => {
  const questions = []
  for (let i = 0; i < 250; i += 1) {
    const params = {}
    if (rnd(3) === 0) params.collection = one(['hoodies', 'sweatpants', 'nope'])
    if (rnd(3) === 0) params.size = one(['m', 'S,xl', ['S', 'L'], ''])
    if (rnd(3) === 0) params.color = one(['black', 'Sand,off-white', 'none'])
    if (rnd(4) === 0) params.min = one(['700', '-5', 'x', ''])
    if (rnd(4) === 0) params.max = one(['900', '649.99', '0'])
    if (rnd(4) === 0) params.stock = one(['1', '0'])
    if (rnd(3) === 0) params.q = one(['hoodie', 'هودي', 'هوديى أسود', 'black pants', ' TEE ', 'zzz', 'بنطلون'])
    params.sort = one(['featured', 'new', 'price-asc', 'price-desc', 'nope'])
    const filters = parseFilters(params)
    questions.push(['filters', 'parseFilters', [params], () => parseFilters(params)])
    questions.push(['filtered', 'filterProducts', [shop.catalog, filters], () => filterProducts(shop.catalog, filters)])
    questions.push(['sorted', 'sortProducts', [shop.catalog.products, filters.sort], () => sortProducts(shop.catalog.products, filters.sort)])
  }
  for (const p of shop.catalog.products) questions.push(['related', 'relatedProducts', [shop.catalog, p], () => relatedProducts(shop.catalog, p)])
  for (const lang of ['en', 'ar']) questions.push(['pieces', 'cartDetails', [shop.catalog, [...skus.slice(0, 9), 'GONE'], lang], () => cartDetails(shop.catalog, [...skus.slice(0, 9), 'GONE'], lang)])
  same(questions)
})

test('the Shopify store\'s old addresses open the same pages', { skip }, () => {
  const paths = ['/', '/shop', '/products/old?variant=3&x=1', '/collections/all', '/collections/winter/products/abc', '/pages/contact-us', '/pages/who-we-are', '/pages/faq', '/policies/refund-policy', '/search?q=polo%20shirt', '/search', '/en-us/cart', '/ar-EG/products/X', '/123/orders/5', '/account/login', '/products/%E0%A4%A', '/Some/Thing', '/blogs/news/x']
  same([
    ...paths.map((p) => {
      const [pathname, query = ''] = p.split('?')
      const params = Object.fromEntries(new URLSearchParams(query))
      return ['old address', 'oldAddress', [pathname, params], () => { const r = oldAddress(pathname, new URLSearchParams(query)); return [r.lang, r.path, Object.fromEntries(r.query), r.hash] }]
    }),
    ...['balloon-fit-pants', 'core-hoodie-black', 'hoodie', 'wide-leg', 'هودي-كور', 'zip-up-hoodie-sand'].map((slug) => ['nearest', 'nearestPage', [shop.catalog, slug, 'en'], () => nearestPage(shop.catalog, slug, 'en')]),
  ])
})

test('where a visitor came from, and on what', { skip }, () => {
  const agents = ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Instagram 300', 'Mozilla/5.0 (Windows NT 10.0) Chrome/130', 'Mozilla/5.0 (Linux; Android 14) [FBAN/FB4A]', 'x musical_ly y', 'Mozilla/5.0 (iPad; CPU OS 17)', '']
  const referrers = ['', 'https://www.google.com/', 'https://l.instagram.com/?u=1', 'https://blog.example.org/a', 'https://shop.example/en', 'android-app://com.google.android.gm', 'nonsense']
  const queries = ['', '?utm_source=facebook', '?utm_source=My%20News', '?gclid=1', '?ttclid=2', '?fbclid=abc']
  same([
    ...agents.map((a) => ['device', 'deviceOf', [a], () => deviceOf(a)]),
    ...agents.flatMap((agent) => referrers.flatMap((referrer) => queries.map((query) => ['source', 'sourceOf', [agent, referrer, query, 'shop.example'], () => sourceOf({ agent, referrer, query, host: 'shop.example' })]))),
  ])
})

test('what Arena sends is accepted, tidied or refused alike', { skip }, () => {
  const changes = [
    () => {}, (p) => { p.catalog.products[0].slug = 'A B' }, (p) => { p.catalog.products[1].slug = p.catalog.products[0].slug }, (p) => { p.catalog.products[0].variants[0].price = -1 }, (p) => { p.catalog.products[0].variants[0].stock = 1.5 },
    (p) => { p.catalog.products[0].variants[0].color = 'none' }, (p) => { p.catalog.products[0].variants = [] }, (p) => { p.catalog.products[0].name = { en: '' } }, (p) => { p.catalog.products[0].collections = ['tops', 'gone', 'tops'] },
    (p) => { delete p.site }, (p) => { delete p.catalog.products }, (p) => { p.site.shipping[0].price = '' }, (p) => { p.site.socials = { instagram: 'javascript:alert(1)', facebook: 'https://facebook.com/x' } }, (p) => { p.site.metaPixel = '1234567890' },
    (p) => { p.site.banners = [{ title: { en: 'New' }, image: '/media/x.jpg' }] }, (p) => { p.site.offers = [{ id: 1, type: 'PERCENT', name: { en: 'x' }, value: 500 }] }, (p) => { p.site.offers = [{ id: 1, type: 'PERCENT', name: { en: 'x', ar: 'س' }, code: ' wel come ', value: 10 }] },
    (p) => { p.catalog.colors.black.hex = 'nope' }, (p) => { p.catalog.products[0].photos = { black: [`/media/${'a'.repeat(64)}.jpg`], gone: [`/media/${'b'.repeat(64)}.jpg`] } },
  ]
  same(changes.map((change) => {
    const body = payload()
    change(body)
    return [`catalog ${change}`, 'checkPayload', [JSON.parse(JSON.stringify(body))], () => { const r = checkPayload(JSON.parse(JSON.stringify(body))); return [r.catalog, r.site, r.media] }]
  }))
})

// ---------- The website itself, on PHP's own small server ----------

let server, base, storage, whatsapp
const key = () => fs.readFileSync(path.join(storage, 'KEY.txt'), 'utf8').trim()
const arena = (method, where, body, type = 'application/json') => fetch(`${base}/api/sync/${where}`, { method, headers: { authorization: `Bearer ${key()}`, 'content-type': type }, body: body === undefined || Buffer.isBuffer(body) ? body : JSON.stringify(body) })
const order = (extra = {}) => fetch(`${base}/api/orders`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ name: 'Mona Ali', phone: '01001234567', governorate: 'Cairo', area: 'Nasr City', address: '12 Example St', paymentMethod: 'COD', lang: 'en', items: [{ sku: 'P0-black-M', quantity: 1 }], ...extra }),
}).then(async (r) => ({ status: r.status, body: await r.json() }))

before(async () => {
  if (skip) return
  storage = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-php-'))
  // A stand-in for WhatsApp's service.
  whatsapp = { got: [], refuse: null, server: null }
  whatsapp.server = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c)).on('end', () => {
      whatsapp.got.push({ path: req.url, token: req.headers.authorization, ...JSON.parse(Buffer.concat(chunks).toString()) })
      res.writeHead(whatsapp.refuse ? 400 : 200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(whatsapp.refuse ? { error: { code: whatsapp.refuse, message: 'refused' } } : { messages: [{ id: `wamid.${whatsapp.got.length}` }] }))
    })
  })
  await new Promise((resolve) => whatsapp.server.listen(0, '127.0.0.1', resolve))
  const port = await new Promise((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => resolve(p)) }) })
  base = `http://127.0.0.1:${port}`
  server = spawn('php', ['-d', 'post_max_size=64M', '-S', `127.0.0.1:${port}`, '-t', path.join(root, 'php/site'), path.join(root, 'php/test/router.php')], { env: { ...process.env, STORAGE_DIR: storage, WHATSAPP_API_URL: `http://127.0.0.1:${whatsapp.server.address().port}`, PHP_CLI_SERVER_WORKERS: '4' }, stdio: 'ignore', detached: true })
  for (let i = 0; i < 100; i += 1) {
    if (await fetch(`${base}/robots.txt`).then(() => true, () => false)) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error('PHP\'s server did not start')
})
after(() => {
  whatsapp?.server?.close()
  if (!server) return
  try { process.kill(-server.pid) } catch { /* gone already */ }
  fs.rmSync(storage, { recursive: true, force: true })
})

test('only Arena\'s key opens the sync, and the website\'s own files stay closed', { skip }, async () => {
  assert.match(key(), /^[\w-]{40,}$/, 'made by itself on the first visit')
  assert.equal(fs.statSync(path.join(storage, 'KEY.txt')).mode & 0o077, 0, 'nobody else on the server reads it')
  assert.equal((await fetch(`${base}/api/sync/orders`)).status, 401)
  assert.equal((await fetch(`${base}/api/sync/orders`, { headers: { authorization: 'Bearer wrong' } })).status, 401)
  for (const p of ['/app/main.php', '/app/lib/sync.php', '/.htaccess', '/.user.ini', '/error_log']) assert.equal((await fetch(base + p)).status, 403, p)
  assert.equal((await order()).status, 503, 'no orders before Arena sent the products')
})

test('photos and products from Arena, by PUT or POST', { skip }, async () => {
  const photo = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('a photo')])
  const name = `${(await import('node:crypto')).createHash('sha256').update(photo).digest('hex')}.jpg`
  assert.deepEqual((await (await arena('POST', 'media', { names: [name] })).json()).missing, [name])
  const body = payload()
  body.catalog.products[0].photos = { black: [`/media/${name}`] }
  assert.equal((await arena('POST', 'catalog', body)).status, 409, 'not before its photos')
  assert.equal((await arena('PUT', `media/${'a'.repeat(64)}.jpg`, photo, 'image/jpeg')).status, 400, 'the name is the content\'s')
  assert.equal((await arena('PUT', `media/${name}`, photo, 'image/jpeg')).status, 200)
  fs.rmSync(path.join(storage, 'media', name))
  assert.equal((await arena('POST', `media/${name}`, photo, 'image/jpeg')).status, 200, 'for a host that refuses PUT')
  const sent = await arena('POST', 'catalog', body)
  assert.equal(sent.status, 200, await sent.text())
})

test('two customers are never sold the last piece', { skip }, async () => {
  const { stock } = shop.catalog.products[1].variants.find((v) => v.sku === 'P1-black-M')
  assert.equal(stock, 4)
  const answers = await Promise.all(Array.from({ length: 12 }, (_, i) => order({ phone: `0100123${1000 + i}`, items: [{ sku: 'P1-black-M', quantity: 1 }] })))
  const placed = answers.filter((a) => a.status === 201)
  assert.equal(placed.length, stock)
  assert.equal(new Set(placed.map((a) => a.body.number)).size, stock, 'each with its own number')
  assert.ok(answers.filter((a) => a.status !== 201).every((a) => a.status === 409 && a.body.problems[0].available === 0))
})

test('an order to Arena and its status back; the customer follows it with their phone', { skip }, async () => {
  const waiting = (await (await arena('GET', 'orders')).json()).orders
  assert.equal(waiting.length, 4)
  const [{ number, total, customer }] = waiting
  assert.equal(total, 1050.5 + 65)
  await arena('POST', 'orders/received', { orders: waiting.map((o) => ({ number: o.number, orderNumber: 'AW-1' })), highest: 'W-10050' })
  assert.equal((await (await arena('GET', 'orders')).json()).orders.length, 0)
  await arena('POST', 'orders/status', { orders: [{ number, status: 'SHIPPED', trackingNumber: 'T1' }] })
  const track = (phone) => fetch(`${base}/api/orders/track`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ number, phone }) })
  assert.equal((await (await track(customer.phone)).json()).order.status, 'SHIPPED')
  assert.equal((await track('01099999999')).status, 404)
  assert.equal((await order({ phone: '01001239999' })).body.number, 'W-10051', 'numbers go on after the highest one Arena has')
})

test('six tries for one mobile number, many for an address that phones share', { skip }, async () => {
  const tries = []
  for (let i = 0; i < 7; i += 1) tries.push((await order({ phone: '01555555555', name: '' })).status)
  assert.deepEqual(tries, [400, 400, 400, 400, 400, 400, 429])
  assert.equal((await order({ phone: '01566666666', name: '' })).status, 400, 'the next customer is let in')
})

test('a backup of the orders put back on an empty website', { skip }, async () => {
  const backup = await (await arena('GET', 'backup')).json()
  assert.equal(backup.orders.length, 5)
  fs.rmSync(path.join(storage, 'orders'), { recursive: true, force: true })
  assert.equal((await (await arena('POST', 'backup', backup)).json()).added, 5)
  assert.equal((await (await arena('POST', 'backup', backup)).json()).added, 0, 'not twice')
})

// ---------- WhatsApp: the message, and the customer's yes ----------

const WA = { phoneId: '111111111', token: 't'.repeat(40), shop: 'Arena Wear', contact: '01000000000', templates: { ar: { name: 'received_2', blanks: 6 }, en: { name: 'received_1', blanks: 5 } } }
const collect = async () => (await arena('GET', 'orders')).json()
const received = (list, answers = []) => arena('POST', 'orders/received', { orders: list.map((o) => ({ number: o.number, orderNumber: 'AW-2', answerAt: o.answer?.at })), answers })
const visit = async () => { await fetch(`${base}/api/visit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); await new Promise((resolve) => setTimeout(resolve, 150)) }
const say = (code, answer) => fetch(`${base}/api/orders/answer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, answer }) })
const sells = () => { const body = payload(); body.catalog.products.forEach((p) => p.variants.forEach((v) => { v.stock = 50 })); return body }

test('the website sends the "we have your order" message itself, once, without Arena', { skip }, async () => {
  assert.equal((await arena('POST', 'catalog', { ...sells(), keys: { metaToken: null } })).status, 200)
  const before = (await order({ phone: '01000000001' })).body
  await visit()
  assert.equal(whatsapp.got.length, 0, 'nothing while the messages are off')
  await received((await collect()).orders)

  assert.equal((await arena('POST', 'catalog', { ...sells(), keys: { metaToken: null, whatsapp: WA } })).status, 200)
  assert.equal(fs.statSync(path.join(storage, 'keys.json')).mode & 0o077, 0, 'nobody else on the server reads the token')
  const mona = (await order({ phone: '01000000002', lang: 'ar', name: 'منى علي' })).body
  const john = (await order({ phone: '01000000003' })).body
  await Promise.all([visit(), visit(), visit()])
  assert.equal(whatsapp.got.length, 2, 'the earlier order gets none, and nobody gets two')
  const [ar, en] = ['201000000002', '201000000003'].map((to) => whatsapp.got.find((m) => m.to === to))
  assert.deepEqual([ar.path, ar.token, ar.template.name, ar.template.language.code], ['/v25.0/111111111/messages', `Bearer ${WA.token}`, 'received_2', 'ar'])
  const texts = ar.template.components[0].parameters.map((p) => p.text)
  assert.deepEqual([...texts.slice(0, 4), texts[5]], ['منى علي', 'Arena Wear', mona.number, '1,015 جنيه', '01000000000'])
  assert.match(texts[4], new RegExp(`^${base}/ar/confirm/${mona.number}-[a-f0-9]{20}$`))
  assert.deepEqual(en.template.components[0].parameters.map((p) => p.text), ['Mona Ali', 'Arena Wear', john.number, '1,015 EGP', `${base}/en/track`], 'an earlier text, until WhatsApp approves the new one')

  // Arena is told, so it doesn't send them again.
  const { orders } = await collect()
  assert.deepEqual(orders.map((o) => [o.number, o.message.state, o.message.id]).sort(), [[mona.number, 'SENT', `wamid.${whatsapp.got.indexOf(ar) + 1}`], [john.number, 'SENT', `wamid.${whatsapp.got.indexOf(en) + 1}`]].sort())
  assert.ok(orders.every((o) => !o.token && texts[4].startsWith(base) && /^\/(ar|en)\/confirm\/W-/.test(o.confirm)))
  assert.ok(!JSON.stringify(before).includes('confirm') && !JSON.stringify(mona).includes(texts[4].slice(-20)), 'the browser isn\'t told the link')
  await received(orders)
})

test('a message that didn\'t go: a wrong number is left, anything else is Arena\'s once it comes', { skip }, async () => {
  const sent = whatsapp.got.length
  whatsapp.refuse = 131026
  const gone = (await order({ phone: '01000000004' })).body
  await visit()
  whatsapp.refuse = 190
  const later = (await order({ phone: '01000000005' })).body
  await visit()
  await visit()
  assert.equal(whatsapp.got.length, sent + 2, 'not tried again at once')
  whatsapp.refuse = null
  const { orders } = await collect()
  const state = (n) => orders.find((o) => o.number === n).message.state
  assert.deepEqual([state(gone.number), state(later.number)], ['FAILED', 'ARENA'])
  await visit()
  assert.equal(whatsapp.got.length, sent + 2, 'the website leaves it now')
  await received(orders)
})

test('the customer says yes from the message, or asks to cancel, and Arena hears it once', { skip }, async () => {
  const { number, token } = (await order({ phone: '01000000006', lang: 'ar' })).body
  await visit()
  const link = whatsapp.got.at(-1).template.components[0].parameters[4].text
  const code = link.split('/').pop()
  assert.match(await (await fetch(`${base}/ar/order/${number}?t=${token}`)).text(), /هتوصلك رسالة على واتساب/)
  const page = async () => (await fetch(link)).text()
  assert.match(await page(), /data-answer="YES"[^]*data-answer="CANCEL"/)
  assert.ok(!(await page()).includes('01000000006'), 'the page doesn\'t show the number')
  assert.match(await (await fetch(link.slice(0, -1) + (link.endsWith('0') ? '1' : '0'))).text(), /الأوردر مش موجود/)
  assert.equal((await say(`${number}-${'0'.repeat(20)}`, 'YES')).status, 404)
  assert.equal((await say(code, 'MAYBE')).status, 400)

  // Before Arena has the order, the answer comes with it.
  assert.equal((await say(code, 'YES')).status, 200)
  let got = await collect()
  assert.deepEqual([got.orders[0].answer.is, got.answers], ['YES', []])
  await received(got.orders)
  assert.deepEqual((await collect()).answers, [])

  // Changed later: on its own, until Arena says it has it.
  assert.equal((await say(code, 'CANCEL')).status, 200)
  assert.match(await page(), /طلب الإلغاء وصلنا/)
  got = await collect()
  assert.deepEqual(got.answers.map((a) => [a.number, a.answer]), [[number, 'CANCEL']])
  assert.equal((await say(code, 'YES')).status, 200)
  await received([], got.answers)
  got = await collect()
  assert.deepEqual(got.answers.map((a) => a.answer), ['YES'], 'the newer one still comes')
  await received([], got.answers)
  assert.deepEqual((await collect()).answers, [])

  await arena('POST', 'orders/status', { orders: [{ number, status: 'SHIPPED' }] })
  assert.equal((await say(code, 'CANCEL')).status, 409)
  assert.doesNotMatch(await page(), /data-answer/)
})
