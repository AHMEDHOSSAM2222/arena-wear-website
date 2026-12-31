'use client'

import { useState } from 'react'
import { OrderStatus, OrderLines } from './OrderSummary.js'

// Find an order by its number and the mobile number it was placed with.
export default function TrackView({ lang, dict }) {
  const [number, setNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const t = dict.track

  async function find(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setOrder(null)
    try {
      const r = await fetch('/api/orders/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ number, phone }) })
      const data = await r.json().catch(() => ({}))
      if (r.ok) setOrder(data.order)
      else setError(r.status === 404 ? t.notFound : data.message || t.notFound)
    } catch {
      setError(t.notFound)
    }
    setBusy(false)
  }

  return (
    <>
      <form className="sheet track-form" onSubmit={find}>
        <div className="co-field">
          <label htmlFor="tr-number">{t.number}</label>
          <input id="tr-number" className="input mono" dir="ltr" placeholder={t.numberPlaceholder} value={number} onChange={(e) => setNumber(e.target.value)} required />
        </div>
        <div className="co-field">
          <label htmlFor="tr-phone">{t.phone}</label>
          <input id="tr-phone" className="input" type="tel" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? t.finding : t.find}</button>
      </form>
      {error && <p className="form-message" role="alert">{error}</p>}
      {order && (
        <div className="order-grid mt-24" aria-live="polite">
          <section className="sheet order-card">
            <h2 className="order-card-title" dir="ltr">{order.number}</h2>
            <OrderStatus order={order} dict={dict} />
          </section>
          <section className="sheet order-card">
            <h2 className="order-card-title">{dict.order.details}</h2>
            <OrderLines order={order} dict={dict} lang={lang} />
          </section>
        </div>
      )}
    </>
  )
}
