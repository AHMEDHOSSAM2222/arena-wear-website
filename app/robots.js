import { siteUrl } from '@/lib/site.js'
import { isHidden } from '@/lib/source.js'

// Read on every request: opening the website in Arena takes effect at the next sync.
export const dynamic = 'force-dynamic'

export default function robots() {
  if (isHidden()) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/en/cart', '/ar/cart'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
