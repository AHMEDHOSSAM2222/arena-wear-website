import { notFound } from 'next/navigation'
import { Anton, Bodoni_Moda, IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from 'next/font/google'
import '../globals.css'
import Header from '@/components/Header.js'
import Footer from '@/components/Footer.js'
import { CartProvider } from '@/components/CartProvider.js'
import MetaPixel from '@/components/MetaPixel.js'
import { pixelLoader } from '@/lib/pixel.js'
import { LOCALES, hasLocale, dirOf, getDictionary } from '@/lib/i18n.js'
import { getCatalog, getSite, isHidden } from '@/lib/source.js'
import { siteUrl } from '@/lib/site.js'
import { pageMeta } from '@/lib/seo.js'

// The fonts of the Arena system: Bodoni Moda for the name and headings,
// IBM Plex Sans for text, and IBM Plex Sans Arabic for Arabic.
const campaign = Anton({ subsets: ['latin'], weight: '400', variable: '--campaign', display: 'swap' })
const display = Bodoni_Moda({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-bodoni', display: 'swap' })
const body = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-plex', display: 'swap' })
const arabic = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['400', '500', '600', '700'], variable: '--font-plex-ar', display: 'swap' })

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }))
}

export async function generateMetadata({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: 'Arena Wear', template: '%s · Arena Wear' },
    description: dict.meta.description,
    ...pageMeta(lang, '', { description: dict.meta.description }),
    // While the website is being set up, search engines are asked to stay away.
    ...(isHidden() ? { robots: { index: false, follow: false } } : {}),
  }
}

export const viewport = {
  themeColor: '#15130F',
}

export default async function RootLayout({ children, params }) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const site = getSite()
  const catalog = getCatalog()
  // The Meta Pixel, when Arena sent its ID (Website → Connection).
  const pixel = pixelLoader(site.metaPixel)
  return (
    <html lang={lang} dir={dirOf(lang)} className={`${campaign.variable} ${display.variable} ${body.variable} ${arabic.variable}`}>
      <body>
        {pixel && <script id="meta-pixel" dangerouslySetInnerHTML={{ __html: pixel }} />}
        {pixel && <MetaPixel />}
        <CartProvider>
          <Header lang={lang} site={site} catalog={catalog} />
          <main id="main">{children}</main>
          <Footer lang={lang} site={site} catalog={catalog} />
        </CartProvider>
      </body>
    </html>
  )
}
