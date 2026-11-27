import { siteUrl } from '@/lib/site.js'

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/en/cart', '/ar/cart'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
