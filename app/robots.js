import { siteUrl, isHidden } from '@/lib/site.js'

// Read on every request, so turning SITE_HIDDEN off takes effect at the next start.
export const dynamic = 'force-dynamic'

export default function robots() {
  if (isHidden()) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/en/cart', '/ar/cart'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
