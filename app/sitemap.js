import { LOCALES } from '@/lib/i18n.js'
import { getCatalog } from '@/lib/source.js'
import { siteUrl } from '@/lib/site.js'

// The list of pages for Google, in both languages.
export default function sitemap() {
  const base = siteUrl()
  const catalog = getCatalog()
  const paths = [
    '', 'shop', 'about', 'contact', 'policies', 'track',
    ...catalog.collections.map((c) => `collections/${c.slug}`),
    ...catalog.products.map((p) => `products/${p.slug}`),
  ]
  return paths.flatMap((path) => LOCALES.map((lang) => ({
    url: `${base}/${lang}${path ? `/${path}` : ''}`,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `${base}/${l}${path ? `/${path}` : ''}`])) },
  })))
}
