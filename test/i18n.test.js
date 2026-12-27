import { test } from 'node:test'
import assert from 'node:assert/strict'
import en from '../lib/dictionaries/en.js'
import ar from '../lib/dictionaries/ar.js'
import { pickLocale, localizedPath, fill, pick, dirOf } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import site from '../data/sample-site.js'

// Every key path, with arrays counted by length.
function shape(value, path = '') {
  if (Array.isArray(value)) return [`${path}[${value.length}]`]
  if (value && typeof value === 'object') return Object.keys(value).sort().flatMap((k) => shape(value[k], path ? `${path}.${k}` : k))
  return [path]
}
const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

test('Arabic has every word English has, with the same {placeholders}', () => {
  assert.deepEqual(shape(ar), shape(en))
  const walk = (a, b, path) => {
    if (typeof a === 'string') assert.deepEqual(placeholders(b), placeholders(a), path)
    else if (a && typeof a === 'object') for (const k of Object.keys(a)) walk(a[k], b[k], `${path}.${k}`)
  }
  walk(en, ar, 'dict')
})

test('the shop texts are in both languages', () => {
  const both = (v, path) => {
    if (v && typeof v === 'object' && 'en' in v && 'ar' in v) {
      assert.ok(v.en && v.ar, path)
      if (Array.isArray(v.en)) assert.equal(v.ar.length, v.en.length, path)
      return
    }
    if (v && typeof v === 'object') for (const k of Object.keys(v)) both(v[k], `${path}.${k}`)
  }
  both(site, 'site')
})

test('a visitor lands in their language', () => {
  assert.equal(pickLocale({ acceptLanguage: 'ar-EG,ar;q=0.9,en;q=0.8' }), 'ar')
  assert.equal(pickLocale({ acceptLanguage: 'en-US,en;q=0.9,ar;q=0.8' }), 'en')
  assert.equal(pickLocale({ acceptLanguage: 'fr-FR,fr;q=0.9,ar;q=0.5' }), 'ar')
  assert.equal(pickLocale({ acceptLanguage: 'fr' }), 'en')
  assert.equal(pickLocale({ acceptLanguage: 'en;q=0.4,ar;q=0.6' }), 'ar')
  assert.equal(pickLocale({ cookie: 'en', acceptLanguage: 'ar' }), 'en', 'their choice wins')
  assert.equal(pickLocale({ cookie: 'xx', acceptLanguage: '' }), 'en')
})

test('the same page in the other language', () => {
  assert.equal(localizedPath('/en/shop', 'ar'), '/ar/shop')
  assert.equal(localizedPath('/ar', 'en'), '/en')
  assert.equal(localizedPath('/', 'ar'), '/ar')
  assert.equal(localizedPath('/products/core-hoodie', 'ar'), '/ar/products/core-hoodie')
  assert.equal(dirOf('ar'), 'rtl')
  assert.equal(dirOf('en'), 'ltr')
})

test('words, values and prices', () => {
  assert.equal(fill('Only {n} left', { n: 2 }), 'Only 2 left')
  assert.equal(fill('{a} and {b}', { a: 1 }), '1 and {b}')
  assert.equal(pick({ en: 'Black', ar: 'أسود' }, 'ar'), 'أسود')
  assert.equal(pick('plain', 'ar'), 'plain')
  assert.equal(formatPrice(1450, 'en'), 'LE 1,450.00')
  assert.equal(formatPrice(1450, 'ar'), '1,450 ج.م')
  assert.equal(formatPrice(99.5, 'en'), 'LE 99.50')
})
