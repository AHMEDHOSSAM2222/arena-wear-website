import { test } from 'node:test'
import assert from 'node:assert/strict'
import { oldAddress, nearestPage } from '../lib/shopify.js'
import { getCatalog } from '../lib/source.js'

// The address a visitor lands on, written as proxy.js builds it.
function landing(address, visitorLang = 'en') {
  const url = new URL(address, 'https://arenawear.com')
  const to = oldAddress(url.pathname, url.searchParams)
  const query = to.query.toString()
  return `/${to.lang || visitorLang}${to.path ? `/${to.path}` : ''}${query ? `?${query}` : ''}${to.hash}`
}

test('Shopify product and collection links open the same page here', () => {
  assert.equal(landing('/products/core-hoodie'), '/en/products/core-hoodie')
  assert.equal(landing('/products/core-hoodie?variant=40123456', 'ar'), '/ar/products/core-hoodie')
  assert.equal(landing('/products/core-hoodie?utm_source=instagram&variant=1'), '/en/products/core-hoodie?utm_source=instagram')
  assert.equal(landing('/collections/hoodies'), '/en/collections/hoodies')
  assert.equal(landing('/collections/hoodies/black'), '/en/collections/hoodies', 'a Shopify tag filter')
  assert.equal(landing('/collections/hoodies/products/zip-hoodie'), '/en/products/zip-hoodie')
  assert.equal(landing('/collections/all'), '/en/shop')
  assert.equal(landing('/collections'), '/en/shop')
  assert.equal(landing('/Products/Core-Hoodie'), '/en/products/core-hoodie', 'any letter case')
})

test('Shopify pages, policies, search and the cart', () => {
  assert.equal(landing('/pages/about-us'), '/en/about')
  assert.equal(landing('/pages/our-story'), '/en/about')
  assert.equal(landing('/pages/contact'), '/en/contact')
  assert.equal(landing('/pages/shipping-and-returns'), '/en/policies')
  assert.equal(landing('/pages/lookbook'), '/en')
  assert.equal(landing('/policies/refund-policy'), '/en/policies#exchange')
  assert.equal(landing('/policies/shipping-policy'), '/en/policies#shipping')
  assert.equal(landing('/policies/privacy-policy'), '/en/policies#privacy')
  assert.equal(landing('/policies/terms-of-service'), '/en/policies')
  assert.equal(landing('/search?q=hoodie&type=product&options%5Bprefix%5D=last'), '/en/shop?q=hoodie')
  assert.equal(landing('/search'), '/en/shop')
  assert.equal(landing('/cart'), '/en/cart')
  assert.equal(landing('/cart/4012:1'), '/en/cart')
})

test('Shopify account, blog, checkout and order links go home or to tracking', () => {
  assert.equal(landing('/account/login'), '/en')
  assert.equal(landing('/blogs/news/new-drop'), '/en')
  assert.equal(landing('/discount/WELCOME10'), '/en')
  assert.equal(landing('/checkouts/cn/abc'), '/en')
  assert.equal(landing('/61234567/orders/0a1b2c3d'), '/en/track')
})

test('a Shopify market address keeps its language', () => {
  assert.equal(landing('/ar-eg/products/core-hoodie', 'en'), '/ar/products/core-hoodie')
  assert.equal(landing('/en-eg/collections/all', 'ar'), '/en/shop')
})

test('the website\'s own addresses without a language are left as they are', () => {
  assert.equal(landing('/'), '/en')
  assert.equal(landing('/', 'ar'), '/ar')
  assert.equal(landing('/shop?size=M'), '/en/shop?size=M')
  assert.equal(landing('/track'), '/en/track')
  assert.equal(landing('/order/W-10001?t=ab12'), '/en/order/W-10001?t=ab12', 'kept as written')
  assert.equal(landing('/%E0%A4%A'), '/en', 'a broken address does not crash')
})

test('an address that is not a product here goes to the closest product, else the shop', () => {
  const catalog = getCatalog()
  const product = catalog.products[0]
  assert.equal(nearestPage(catalog, product.slug, 'ar'), `/ar/products/${product.slug}`)
  assert.equal(nearestPage(catalog, `${product.slug}-black-2024`, 'en'), `/en/products/${product.slug}`, 'Shopify handles often carry extra words')
  assert.equal(nearestPage(catalog, 'gift-card', 'en'), '/en/shop')
  assert.equal(nearestPage(catalog, 'oversized-hoodie', 'en'), '/en/shop', 'one shared word like "hoodie" is not enough')
  assert.equal(nearestPage(catalog, product.slug.split('-')[0], 'en'), `/en/products/${product.slug}`, 'a one-word address')
  assert.equal(nearestPage(catalog, '', 'en'), '/en/shop')
})
