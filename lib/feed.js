import { pick } from './i18n.js'
import { colorOf, photosFor, variantPrice } from './catalog.js'

// The products as Meta's catalog reads them (Commerce Manager → Catalog →
// Data sources → Data feed): /feeds/meta.xml, an RSS feed with Google's
// product fields. Meta fetches it by itself, every hour or day.
//
// A row per piece: its id is the SKU, and item_group_id (the product's web
// address) keeps the colours and sizes together. The Meta Pixel names
// pieces the same way (pixel.js). A colour without a photo is left out:
// Meta needs one.

const escape = (v) => String(v ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const egp = (n) => `${Number(n).toFixed(2)} EGP`

// Meta reads JPG and PNG; the website's own photo resizer turns a WebP
// into a JPG for whoever doesn't ask for WebP.
const photoUrl = (base, url) => (url.endsWith('.webp') ? `${base}/_next/image?url=${encodeURIComponent(url)}&w=1080&q=75` : `${base}${url}`)

export function feedItems(catalog, base, lang = 'en') {
  const items = []
  for (const p of catalog.products) {
    const name = pick(p.name, lang)
    const description = (pick(p.description, lang) || name).replace(/\s+/g, ' ').trim().slice(0, 5000)
    for (const v of p.variants) {
      const photos = photosFor(p, v.color)
      if (!photos.length) continue
      const price = variantPrice(p, v)
      const before = Number(p.compareAtPrice) > price ? Number(p.compareAtPrice) : null
      items.push({
        id: v.sku, item_group_id: p.slug, title: name, description,
        link: `${base}/${lang}/products/${p.slug}`,
        image_link: photoUrl(base, photos[0]),
        additional_image_link: photos.slice(1, 10).map((u) => photoUrl(base, u)),
        availability: v.stock > 0 ? 'in stock' : 'out of stock',
        condition: 'new', brand: 'Arena Wear',
        price: egp(before ?? price), ...(before ? { sale_price: egp(price) } : {}),
        color: pick(colorOf(catalog, v.color).name, lang), size: v.size,
      })
    }
  }
  return items
}

export function metaFeed(catalog, site, base, lang) {
  const rows = feedItems(catalog, base, lang).map((item) => `<item>${Object.entries(item)
    .flatMap(([key, value]) => (Array.isArray(value) ? value : [value]).map((v) => `<g:${key}>${escape(v)}</g:${key}>`)).join('')}</item>`)
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0"><channel>
<title>${escape(site.name || 'Arena Wear')}</title><link>${escape(base)}</link><description>${escape(site.name || 'Arena Wear')}</description>
${rows.join('\n')}
</channel></rss>
`
}
