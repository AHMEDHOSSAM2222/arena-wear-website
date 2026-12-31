'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import GarmentArt from './GarmentArt.js'
import { useCart } from './CartProvider.js'
import { LOW_STOCK } from '../lib/catalog.js'
import { fill } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { priceLines, subtotal } from '../lib/cart.js'

// The cart: each piece with its price now and its stock, and the total.
// Prices are fetched fresh, so a changed price shows at once.

export default function CartView({ lang, dict, threshold, pairs = {}, cards, recommendations, delivery, returns, preview, canCheckout = false }) {
  const cart = useCart()
  const [details, setDetails] = useState(null)
  const skus = cart.items.map((l) => l.sku).sort().join(',')

  useEffect(() => {
    if (!cart.ready) return undefined
    if (!skus) { setDetails({}); return undefined }
    let live = true
    fetch(`/api/cart?lang=${lang}&skus=${encodeURIComponent(skus)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => { if (live) setDetails(data.items || {}) })
      .catch(() => { if (live) setDetails({}) })
    return () => { live = false }
  }, [cart.ready, skus, lang])

  if (!cart.ready || details === null) return <p className="cart-loading">{dict.cart.loading}</p>

  if (cart.items.length === 0) {
    return (
      <>
        <div className="sheet cart-empty">
          <p>{dict.cart.empty}</p>
          <Link href={`/${lang}/shop`} className="btn btn-primary">{dict.cart.continue}</Link>
        </div>
        {recommendations}
      </>
    )
  }

  const lines = priceLines(cart.items, details)
  const total = subtotal(lines)
  const inBag=new Set(lines.map(l=>l.slug))
  const extras=[...new Set(lines.flatMap(l=>pairs[l.slug]||[]))].filter(id=>!inBag.has(id)).slice(0,2)
  const blocked=lines.some(l=>!l.available)

  return (
    <div className="cart-layout">
      <ul className="sheet cart-lines">
        {lines.map((line) => (
          <li key={line.sku} className={`cart-line${line.available ? '' : ' unavailable'}`}>
            <Link href={line.slug ? `/${lang}/products/${line.slug}` : `/${lang}/shop`} className="cart-thumb" tabIndex={-1} aria-hidden="true">
              {line.image ? <Image src={line.image} alt="" fill sizes="120px" /> : line.kind && <GarmentArt kind={line.kind} color={line.colorHex} print={line.print} label="" />}
            </Link>
            <div className="cart-line-body">
              <div className="cart-line-top">
                <div>
                  <Link href={line.slug ? `/${lang}/products/${line.slug}` : `/${lang}/shop`} className="cart-line-name">{line.name || line.sku}</Link>
                  {line.colorName && <div className="cart-line-meta">{line.colorName} · {line.size === 'One size' ? dict.product.oneSize : line.size}</div>}
                </div>
                <div className="cart-line-total">{line.available ? formatPrice(line.total, lang) : ''}</div>
              </div>
              {line.available ? (
                <>
                  <div className="cart-line-meta">{fill(dict.cart.each, { price: formatPrice(line.price, lang) })}</div>
                  {!preview && !line.lowered && line.stock<=LOW_STOCK && <p className="stock-note low">{fill(dict.product.onlyLeft,{n:line.stock})}</p>}
                  {line.lowered && <p className="stock-note low">{fill(dict.cart.lowered, { n: line.stock })}</p>}
                </>
              ) : (
                <p className="field-error">{dict.cart.unavailable}</p>
              )}
              <div className="cart-line-actions">
                {line.available && (
                  <div className="stepper small" role="group" aria-label={dict.product.quantity}>
                    <button type="button" aria-label={dict.product.decrease} disabled={line.quantity <= 1} onClick={() => cart.setQuantity(line.sku, line.quantity - 1, line.stock)}>−</button>
                    <output aria-live="polite">{line.quantity}</output>
                    <button type="button" aria-label={dict.product.increase} disabled={line.quantity >= line.stock} onClick={() => cart.setQuantity(line.sku, line.quantity + 1, line.stock)}>+</button>
                  </div>
                )}
                <button type="button" className="link-button" onClick={() => cart.remove(line.sku)} aria-label={fill(dict.cart.removeLabel, { name: line.name || line.sku })}>
                  {dict.cart.remove}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="sheet cart-summary" aria-label={dict.cart.subtotal}>
        <div className="summary-row">
          <span>{dict.cart.subtotal}</span>
          <strong>{formatPrice(total, lang)}</strong>
        </div>
        {threshold > 0 ? <div className="ship-progress">
          <p>{total >= threshold ? (lang==='ar'?'وصلت للشحن المجاني':'Free shipping unlocked') :
            (lang==='ar' ? 'فاضل ' + formatPrice(threshold-total,lang) + ' للشحن المجاني' : formatPrice(threshold-total,lang)+' away from free shipping')}</p>
          <progress max={threshold} value={Math.min(total,threshold)} aria-label={dict.cart.shippingNote}/>
        </div> : <p className="hint">{dict.cart.shippingNote}</p>}
        {blocked ? <p role="alert">{lang==='ar'?'احذف القطع غير المتاحة عشان تكمل الطلب':'Remove unavailable items to continue'}</p> : canCheckout ? (
          <Link href={`/${lang}/checkout`} onClick={()=>{for(const line of lines) if(line.lowered) cart.setQuantity(line.sku,line.quantity,line.stock)}} className="btn btn-primary btn-block">{dict.cart.checkout}</Link>
        ) : (
          <>
            <button type="button" className="btn btn-primary btn-block" disabled aria-describedby="checkout-soon">{dict.cart.checkout}</button>
            <p id="checkout-soon" className="hint center">{dict.cart.checkoutSoon}</p>
          </>
        )}
        <Link href={`/${lang}/shop`} className="btn btn-outline btn-block">{dict.cart.continue}</Link>
        <div className="assurance">
          {delivery && <p>{delivery}</p>}
          <Link href={`/${lang}/policies`}>{returns || (lang==='ar'?'الشحن والاسترجاع':'Shipping and returns')}</Link>
        </div>
      </aside>
      {extras.length>0 && <section className="matches">
        <h2 className="wall-title">{lang==='ar'?'كمّل الإطلالة':'Complete the look'}</h2>
        <div className="product-grid">{extras.map(id=>cards[id])}</div>
      </section>}
    </div>
  )
}
