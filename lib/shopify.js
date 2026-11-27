// The addresses the Shopify store used, so links shared on Instagram and
// WhatsApp, and the pages Google knows, keep opening the right page once
// the domain moves here. proxy.js sends every address without a language
// through oldAddress(); the product and collection pages use nearestPage()
// for an address that isn't on the website (any more).
//
//   /products/core-hoodie?variant=4123     → /en/products/core-hoodie
//   /collections/hoodies/products/zip      → /en/products/zip
//   /collections/all, /search?q=hoodie     → /en/shop, /en/shop?q=hoodie
//   /pages/about-us, /pages/contact        → /en/about, /en/contact
//   /policies/refund-policy                → /en/policies#exchange
//   /ar-eg/products/core-hoodie            → /ar/products/core-hoodie
//
// The language is the visitor's (proxy.js), unless the old address had one.

const MARKET = /^(en|ar)-[a-z]{2}$/i
const HOME = new Set(['account', 'blogs', 'apps', 'tools', 'checkout', 'checkouts', 'discount', 'a', 'password', 'gift_cards'])
const POLICY_PAGE = /shipping|delivery|return|refund|exchange|privacy|terms|faq|polic/
const POLICIES = { 'refund-policy': 'exchange', 'shipping-policy': 'shipping', 'privacy-policy': 'privacy' }

const clean = (segment) => decodeURIComponent(String(segment || '')).trim().toLowerCase()
const rawSegments = (pathname) => String(pathname || '').split('/').filter(Boolean)
function safeSegments(pathname) {
  try { return rawSegments(pathname).map(clean) } catch { return [] }
}

// Where an address without a language goes: { lang, path, query, hash }.
// lang is null when the visitor's own language should be used.
export function oldAddress(pathname, searchParams = new URLSearchParams()) {
  const segments = safeSegments(pathname)
  const raw = segments.length ? rawSegments(pathname) : []
  let lang = null
  if (MARKET.test(segments[0] || '')) { lang = segments.shift().slice(0, 2); raw.shift() }
  const query = new URLSearchParams(searchParams)
  query.delete('variant')
  const to = (path, extra = {}) => ({ lang, path, query: extra.query ?? query, hash: extra.hash || '' })
  const [first, second, third, fourth] = segments

  switch (first) {
    case 'collections':
      if (third === 'products' && fourth) return to(`products/${fourth}`)
      if (!second || second === 'all' || second === 'vendors' || second === 'types') return to('shop')
      return to(`collections/${second}`)
    case 'products':
      return to(second ? `products/${second}` : 'shop')
    case 'pages': {
      const page = second || ''
      if (page.includes('contact')) return to('contact')
      if (page.includes('about') || page.includes('story') || page.includes('who-we')) return to('about')
      if (POLICY_PAGE.test(page)) return to('policies')
      return to('')
    }
    case 'policies':
      return to('policies', { hash: POLICIES[second] ? `#${POLICIES[second]}` : '' })
    case 'search': {
      const q = new URLSearchParams()
      if (query.get('q')) q.set('q', query.get('q').slice(0, 80))
      return to('shop', { query: q })
    }
    case 'cart':
      return to('cart')
    default:
      break
  }
  if (HOME.has(first)) return to('')
  // An order's page from a Shopify email: /12345678/orders/… → tracking.
  if (/^\d+$/.test(first || '') && ['orders', 'checkouts'].includes(second)) return to('track')
  // Anything else is one of the website's own addresses: as it was written.
  return to(raw.join('/'))
}

// For a product or collection address that isn't on the website: the
// product whose address and name share the most words with it (at least
// half of them, and at least two — one word like "hoodie" is not enough),
// else the shop.
export function nearestPage(catalog, slug, lang) {
  const words = clean(slug).split(/[^a-z0-9]+/).filter((w) => w.length > 1)
  let best = null
  let bestScore = 0
  for (const p of catalog.products || []) {
    const text = `${p.slug} ${p.name?.en || ''}`.toLowerCase()
    const score = words.filter((w) => text.includes(w)).length
    if (score > bestScore) { best = p; bestScore = score }
  }
  const needed = words.length === 1 ? 1 : Math.max(2, Math.ceil(words.length / 2))
  if (best && bestScore >= needed) return `/${lang}/products/${best.slug}`
  return `/${lang}/shop`
}
