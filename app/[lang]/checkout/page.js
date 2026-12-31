import Steps from '@/components/Steps.js'
import {delivery,returns} from '@/lib/delivery.js'
import Link from 'next/link'
import CheckoutView from '@/components/CheckoutView.js'
import { getDictionary } from '@/lib/i18n.js'
import { getSite, canOrder } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'

// Read on every visit: the shipping prices and InstaPay can change.
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { lang } = await params
  return { ...pageMeta(lang, 'checkout', { title: getDictionary(lang).checkout.title }), robots: { index: false } }
}

export default async function Checkout({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const site = getSite()
  return (
    <div className="container checkout-page">
      <Steps lang={lang} step={1}/>
      <h1 className="wall-title">{dict.checkout.title}</h1>
      {canOrder() ? (
        <CheckoutView
          lang={lang}
          dict={{ checkout: dict.checkout, cart: dict.cart, product: dict.product, order: dict.order }}
          threshold={site.freeShippingAt} governorates={site.shipping.map(g=>({...g,estimate:delivery(site,lang,g.name.en)}))}
          exchange={returns(site,lang)}
          instapay={site.instapay || ''}
        />
      ) : (
        <div className="sheet cart-empty">
          <p>{dict.checkout.closed}</p>
          <Link href={`/${lang}/cart`} className="btn btn-outline">{dict.checkout.backToCart}</Link>
        </div>
      )}
    </div>
  )
}
