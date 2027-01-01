import { fill, pick } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'

// An order as the customer sees it: where it stands, what is in it, and
// what it costs. Used on the thank-you page and the tracking page.

const STEP = { RECEIVED: 0, PENDING: 0, PACKING: 1, READY: 1, SHIPPED: 2, DELIVERED: 3 }

export function OrderStatus({ order, dict }) {
  const stopped = order.status === 'CANCELLED' || order.status === 'RETURNED'
  const step = STEP[order.status] ?? 0
  return (
    <div className="order-status">
      <div className="order-status-head">
        <span className="hint">{dict.order.status}</span>
        <strong className={stopped ? 'status-stopped' : undefined}>{dict.order.statuses[order.status] || order.status}</strong>
      </div>
      {stopped ? (
        <p className="hint">{dict.order.cancelled}</p>
      ) : (
        <ol className="steps" aria-label={dict.order.status}>
          {dict.order.steps.map((label, i) => (
            <li key={label} className={i < step ? 'done' : i === step ? 'current' : undefined} aria-current={i === step ? 'step' : undefined}>
              <span className="step-dot" aria-hidden="true" />
              <span>{label}</span>
            </li>
          ))}
        </ol>
      )}
      {order.trackingNumber && (
        <p className="hint">{dict.order.trackingNumber}: <strong className="mono" dir="ltr">{order.trackingNumber}</strong></p>
      )}
    </div>
  )
}

// What the offers and the code took off, a line each. (The mark before the
// minus keeps it on the number's left in Arabic too.)
export function Discounts({ discounts = [], lang }) {
  return discounts.map((d) => (
    <div className="summary-row small off" key={`${pick(d.name, 'en')}|${d.code}`}>
      <span>{pick(d.name, lang)}{d.code && <> · <bdi className="mono">{d.code}</bdi></>}</span>
      <span className="num">{`\u200e−${formatPrice(d.amount, lang)}`}</span>
    </div>
  ))
}

export function OrderLines({ order, dict, lang }) {
  const ar = lang === 'ar'
  return (
    <div className="order-lines">
      <ul>
        {order.items.map((l) => (
          <li key={l.sku}>
            <span>
              <strong>{ar ? l.nameAr || l.name : l.name}</strong>
              <span className="hint">{ar ? l.colorNameAr || l.colorName : l.colorName} · {l.size === 'One size' ? dict.product.oneSize : l.size} · × {l.quantity}</span>
            </span>
            <span className="num">{formatPrice(l.total, lang)}</span>
          </li>
        ))}
      </ul>
      <div className="summary-row small"><span>{dict.checkout.subtotal}</span><span>{formatPrice(order.subtotal, lang)}</span></div>
      <Discounts discounts={order.discounts} lang={lang} />
      <div className="summary-row small"><span>{dict.checkout.shipping}</span><span>{order.freeShipping ? dict.checkout.free : formatPrice(order.shipping, lang)}</span></div>
      <div className="summary-row"><span>{dict.checkout.total}</span><strong>{formatPrice(order.total, lang)}</strong></div>
      <p className="hint">
        {dict.order.paidBy}: {order.payment.method === 'INSTAPAY' ? dict.checkout.instapay : dict.checkout.cod}
        {order.payment.reference ? <> · <span dir="ltr">{order.payment.reference}</span></> : null}
      </p>
    </div>
  )
}

// The message a customer sends the shop on WhatsApp about their order.
export function whatsappMessage(order, dict, lang) {
  const ar = lang === 'ar'
  return [
    dict.order.whatsappIntro,
    fill(dict.order.whatsappOrder, { number: order.number }),
    ...order.items.map((l) => `• ${l.quantity} × ${ar ? l.nameAr || l.name : l.name} (${ar ? l.colorNameAr || l.colorName : l.colorName}, ${l.size})`),
    fill(dict.order.whatsappTotal, { total: formatPrice(order.total, lang) }),
  ].join('\n')
}
