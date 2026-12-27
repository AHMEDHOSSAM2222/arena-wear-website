import Steps from '@/components/Steps.js'
import ProductCard from '@/components/ProductCard.js'
import {getCatalog} from '@/lib/source.js'
import {complements} from '@/lib/style.js'
import {delivery,returns} from '@/lib/delivery.js'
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
  const site=getSite()
  const catalog=getCatalog()
  const pairs=Object.fromEntries(catalog.products.map(p=>[p.slug,complements(catalog,p).map(r=>r.slug)]))
  const ids=new Set(Object.values(pairs).flat())
  const cards=Object.fromEntries(catalog.products.filter(p=>ids.has(p.slug)).map(p=>[p.slug,
    <ProductCard key={p.slug} product={p} catalog={catalog} lang={lang}/>]))
  return (
    <div className="container cart-page">
      <Steps lang={lang} step={0}/>
      <h1 className="page-title">{dict.cart.title}</h1>
      <CartView threshold={site.freeShippingAt} pairs={pairs} cards={cards} preview={!!site.preview}
        delivery={delivery(site,lang)} returns={returns(site,lang)} lang={lang} dict={{ cart: dict.cart, product: dict.product }} canCheckout={canOrder()} />
    </div>
  )
}
