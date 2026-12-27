import { SavedProvider } from '@/components/Saved.js'
import { notFound } from 'next/navigation'
import { Anton, IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from 'next/font/google'
import '../globals.css'
import '../studio.css'
import '../runway.css'
import '../shopping.css'
import Header from '@/components/Header.js'
import Footer from '@/components/Footer.js'
import { CartProvider } from '@/components/CartProvider.js'
import MetaPixel from '@/components/MetaPixel.js'
import { pixelLoader } from '@/lib/pixel.js'
import { LOCALES, hasLocale, dirOf, getDictionary } from '@/lib/i18n.js'
import { getCatalog, getSite, isHidden } from '@/lib/source.js'
import { siteUrl } from '@/lib/site.js'
import { pageMeta } from '@/lib/seo.js'

// The ARENA fonts: Anton (tall, condensed) for headlines, IBM Plex Sans
// for text, and IBM Plex Sans Arabic for Arabic.
const campaign = Anton({ subsets: ['latin'], weight: '400', variable: '--campaign', display: 'swap' })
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
  themeColor: '#080808',
}

export default async function RootLayout({ children, params }) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const site = getSite()
  const catalog = getCatalog()
  // The Meta Pixel, when Arena sent its ID (Website → Connection).
  const pixel = pixelLoader(site.metaPixel)
  return (
    <html lang={lang} dir={dirOf(lang)} className={`${campaign.variable} ${body.variable} ${arabic.variable}`}>
      <body>
        {pixel && <script id="meta-pixel" dangerouslySetInnerHTML={{ __html: pixel }} />}
        {pixel && <MetaPixel />}
        <CartProvider><SavedProvider>
          <Header lang={lang} site={site} catalog={catalog} />
          <main id="main">{children}</main>
          <Footer lang={lang} site={site} catalog={catalog} />
        </SavedProvider></CartProvider>
      </body>
    </html>
  )
}
