import { SavedProvider } from '@/components/Saved.js'
import { notFound } from 'next/navigation'
import { Archivo, IBM_Plex_Sans_Arabic, Lalezar } from 'next/font/google'
import '../tears.css'
import '../globals.css'
import Chat from '@/components/Chat.js'
import CartView from '@/components/CartView.js'
import { delivery, returns } from '@/lib/delivery.js'
import Header from '@/components/Header.js'
import Footer from '@/components/Footer.js'
import { CartProvider, CartPanel } from '@/components/CartProvider.js'
import MetaPixel from '@/components/MetaPixel.js'
import Visits from '@/components/Visits.js'
import { pixelLoader } from '@/lib/pixel.js'
import { LOCALES, hasLocale, dirOf, getDictionary } from '@/lib/i18n.js'
import { getCatalog, getSite, isHidden, isLive, canOrder } from '@/lib/source.js'
import { siteUrl, whatsappLink } from '@/lib/site.js'
import { pageMeta } from '@/lib/seo.js'

// Archivo goes from narrow (the words on the posters) to wide (the titles);
// Lalezar is its match in Arabic. No Arial behind Archivo: it would take the
// Arabic letters before Lalezar and Plex get them.
const latin = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap', adjustFontFallback: false })
const arabicTitles = Lalezar({ subsets: ['arabic'], weight: '400', variable: '--font-lalezar', display: 'swap' })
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
  themeColor: '#111111',
}

export default async function RootLayout({ children, params }) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const site = getSite()
  const catalog = getCatalog()
  const dict = getDictionary(lang)
  const chat = isLive() && whatsappLink(site)
  // The Meta Pixel, when Arena sent its ID (Website → Connection).
  const pixel = pixelLoader(site.metaPixel)
  return (
    <html suppressHydrationWarning lang={lang} dir={dirOf(lang)} className={`${latin.variable} ${arabic.variable} ${arabicTitles.variable}`}>
      <body>
        {pixel && <script id="meta-pixel" dangerouslySetInnerHTML={{ __html: pixel }} />}
        {pixel && <MetaPixel />}
        <Visits />
        <CartProvider><SavedProvider>
          <Header lang={lang} site={site} catalog={catalog} />
          <main id="main">{children}</main>
          <Footer lang={lang} site={site} catalog={catalog} />
          {chat && <Chat href={chat} text={dict.contact.needHelp} name={dict.contact.whatsApp} close={dict.shop.close} />}
          <CartPanel lang={lang} title={dict.cart.title} close={dict.shop.close} viewCart={dict.product.viewCart}>
            <CartView lang={lang} dict={{ cart: dict.cart, product: dict.product }} preview={!!site.preview}
              threshold={site.freeShippingAt} delivery={delivery(site, lang)} returns={returns(site, lang)} canCheckout={canOrder()} />
          </CartPanel>
        </SavedProvider></CartProvider>
      </body>
    </html>
  )
}
