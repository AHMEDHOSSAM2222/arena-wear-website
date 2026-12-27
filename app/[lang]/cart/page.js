import CartView from '@/components/CartView.js'
import { canOrder, getSite } from '@/lib/source.js'
import { getDictionary } from '@/lib/i18n.js'
import { pageMeta } from '@/lib/seo.js'

// Read on every visit: ordering opens once Arena has sent the products.
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { lang } = await params
  return { ...pageMeta(lang, 'cart', { title: getDictionary(lang).cart.title }), robots: { index: false } }
}

export default async function Cart({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  return (
    <div className="container cart-page">
      <h1 className="page-title">{dict.cart.title}</h1>
      <CartView threshold={getSite().freeShippingAt} lang={lang} dict={{ cart: dict.cart, product: dict.product }} canCheckout={canOrder()} />
    </div>
  )
}
