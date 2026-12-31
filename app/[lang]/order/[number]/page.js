import Steps from '@/components/Steps.js'
import Link from 'next/link'
import { getDictionary, fill, pick } from '@/lib/i18n.js'
import { getSite } from '@/lib/source.js'
import { whatsappLink } from '@/lib/site.js'
import { findOrder, publicOrder } from '@/lib/orders.js'
import { OrderStatus, OrderLines, whatsappMessage } from '@/components/OrderSummary.js'
import { ChatIcon } from '@/components/Icons.js'
import { PurchaseEvent } from '@/components/MetaPixel.js'

// The thank-you page after ordering, and the customer's order page later:
// /en/order/W-10001?t=<the order's secret>. Without the secret, nothing.
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { lang } = await params
  return { title: getDictionary(lang).order.details, robots: { index: false, follow: false } }
}

export default async function OrderPage({ params, searchParams }) {
  const { lang, number } = await params
  const { t } = await searchParams
  const dict = getDictionary(lang)
  const found = findOrder(decodeURIComponent(number))
  if (!found || !t || found.token !== t) {
    return (
      <div className="container not-found">
        <h1 className="wall-title">{dict.order.notFound}</h1>
        <Link href={`/${lang}/track`} className="btn btn-primary">{dict.order.track}</Link>
      </div>
    )
  }
  const order = publicOrder(found)
  const site = getSite()
  const chat = whatsappLink(site, whatsappMessage(order, dict, lang))
  const firstName = order.customer.name.split(' ')[0]

  return (
    <div className="container order-page">
      {site.metaPixel && <PurchaseEvent order={order} />}
      <Steps lang={lang} step={2}/>
      <div className="sheet order-hero">
        <div className="receipt-number" dir="ltr">{order.number}</div>
        <p className="eyebrow">{fill(dict.order.keep, { number: order.number })}</p>
        <h1 className="wall-title">{fill(dict.order.title, { name: firstName })}</h1>
        <p className="lead">{fill(dict.order.placed, { number: order.number })} {pick(site.delivery,lang) && fill(dict.order.next, { days: pick(site.delivery, lang) })}</p>
        {order.payment.method === 'INSTAPAY' && <p className="lead">{fill(dict.order.instapayCheck, { reference: order.payment.reference })}</p>}
        <div className="order-actions">
          {chat && (
            <a href={chat} target="_blank" rel="noopener noreferrer" className="btn btn-gold"><ChatIcon /> {dict.order.whatsapp}</a>
          )}
          <Link href={`/${lang}/shop`} className="btn btn-outline">{dict.order.continue}</Link>
        </div>
      </div>
      <div className="order-grid">
        <section className="sheet order-card">
          <OrderStatus order={order} dict={dict} />
          <p className="hint">{dict.order.deliverTo}: {lang === 'ar' ? order.customer.governorateAr : order.customer.governorate} · {order.customer.area}</p>
        </section>
        <section className="sheet order-card">
          <h2 className="order-card-title">{dict.order.details}</h2>
          <OrderLines order={order} dict={dict} lang={lang} />
        </section>
      </div>
    </div>
  )
}
