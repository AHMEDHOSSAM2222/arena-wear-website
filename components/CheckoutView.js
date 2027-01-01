'use client'

import { useEffect, useRef, useState } from 'react'
import { shippingFee } from '../lib/shipping.js'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import GarmentArt from './GarmentArt.js'
import { useCart } from './CartProvider.js'
import { fill, pick } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { normalizePhone } from '../lib/phone.js'
import { priceLines, subtotal as linesTotal } from '../lib/cart.js'
import { priceBag, normalizeCode } from '../lib/offers.js'
import { Discounts } from './OrderSummary.js'
import { track, contentsOf } from '../lib/pixel.js'
import { currentVisit } from '../lib/visit-client.js'

// Checkout: the customer's details, the governorate (for shipping), and
// cash on delivery or InstaPay, and a discount code. The website checks it
// all again when the order is placed (app/api/orders).

// The code stays while the browser tab is open, so a refresh keeps it.
const CODE_KEY = 'arena-code'
const savedCode = () => { try { return window.sessionStorage.getItem(CODE_KEY) || '' } catch { return '' } }
const saveCode = (code) => { try { if (code) window.sessionStorage.setItem(CODE_KEY, code); else window.sessionStorage.removeItem(CODE_KEY) } catch { /* private window */ } }

function Field({ id, label, error, hint, children }) {
  return (
    <div className={`co-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p className="field-error" id={`${id}-error`}>{error}</p> : hint ? <p className="hint">{hint}</p> : null}
    </div>
  )
}

// This checkout's own number, until its order is placed (lib/checkouts.js).
const ID_KEY = 'arena-checkout'
function checkoutId() {
  try {
    let id = window.localStorage.getItem(ID_KEY)
    if (!id) {
      id = [...window.crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('')
      window.localStorage.setItem(ID_KEY, id)
    }
    return id
  } catch { return '' }
}

export default function CheckoutView({ lang, dict, governorates, instapay, threshold, exchange }) {
  const cart = useCart()
  const router = useRouter()
  const [details, setDetails] = useState(null)
  const [offers, setOffers] = useState([])
  const [typed, setTyped] = useState('')
  const [coded, setCoded] = useState(null) // { code, offer, problem }
  const [form, setForm] = useState({ name: '', phone: '', phone2: '', governorate: '', area: '', address: '', notes: '', paymentMethod: 'COD', reference: '', website: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [placing, setPlacing] = useState(false)
  const skus = cart.items.map((l) => l.sku).sort().join(',')
  const c = dict.checkout

  async function loadDetails(code = coded?.code ?? normalizeCode(savedCode())) {
    if (!skus) { setDetails({}); return }
    try {
      const r = await fetch(`/api/cart?lang=${lang}&skus=${encodeURIComponent(skus)}${code ? `&code=${encodeURIComponent(code)}` : ''}`)
      if (r.status === 429) {
        setMessage((await r.json()).message)
        setCoded(null)
        if (code) await loadDetails('')
        return
      }
      const data = await r.json()
      setOffers(data.offers || [])
      setCoded(data.coded || null)
      setDetails(data.items || {})
      // Only a code that works is kept.
      saveCode(data.coded?.offer ? data.coded.code : '')
    } catch { setDetails({}) }
  }
  function applyCode(code) {
    setErrors((er) => ({ ...er, code: undefined }))
    if (!code) { setTyped(''); saveCode(''); setCoded(null) }
    loadDetails(code)
  }
  useEffect(() => { if (cart.ready) loadDetails() }, [cart.ready, skus]) // eslint-disable-line react-hooks/exhaustive-deps

  // The Meta Pixel (when the website has one): checkout started, once the
  // cart's prices are known.
  const started = useRef(false)
  const placed = useRef(false)
  useEffect(() => {
    if (started.current || !details || !cart.items.length) return
    const known = priceLines(cart.items, details).filter((l) => l.available)
    if (!known.length) return
    started.current = true
    track('InitiateCheckout', contentsOf(known, linesTotal(known)))
  }, [details]) // eslint-disable-line react-hooks/exhaustive-deps

  // Once there is a mobile number, the website keeps the checkout so far,
  // a moment after the last change: if it is never finished the shop can
  // ask (the line under the number says so).
  const kept = useRef('')
  useEffect(() => {
    if (!details || !cart.items.length || normalizePhone(form.phone) === null) return undefined
    const timer = setTimeout(() => {
      const { name, phone, governorate, area } = form
      const body = JSON.stringify({ id: checkoutId(), name, phone, governorate, area, lang, code: coded?.offer ? coded.code : '', items: cart.items })
      if (placed.current || body === kept.current) return
      kept.current = body
      fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
    }, 1200)
    return () => clearTimeout(timer)
  }, [details, cart.items, coded, form, lang])

  if (!cart.ready || details === null) return <p className="cart-loading">{dict.cart.loading}</p>
  if (!cart.items.length) {
    return (
      <div className="sheet cart-empty">
        <p>{c.empty}</p>
        <Link href={`/${lang}/shop`} className="btn btn-primary">{dict.cart.emptyCta}</Link>
      </div>
    )
  }

  const lines = priceLines(cart.items, details)
  if(lines.some(l=>!l.available || l.lowered))return <section className="sheet cart-empty">
    <p role="alert">{c.notAvailable}</p>
    <Link className="btn btn-primary" href={`/${lang}/cart`}>{c.backToCart}</Link>
  </section>
  const bag = priceBag(lines, offers, coded?.offer || null)
  const fee = (price) => (bag.freeShipping ? 0 : shippingFee(bag.total, price, threshold))
  const governorate = governorates.find((g) => g.name.en === form.governorate)
  const shipping = governorate ? fee(governorate.price) : null
  const total = bag.total + (shipping || 0)
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setErrors((er) => ({ ...er, [key]: undefined })) }
  const err = (key) => (errors[key] ? c.errors[key] : null)

  const codeError = errors.code ? c.errors.code[errors.code] || c.errors.code.unknown : coded?.problem ? c.errors.code[coded.problem] : null
  function codeText() {
    const s = bag.code
    if (s?.state === 'applied') return fill(c.codeWorks, { code: coded.code })
    if (s?.state === 'better') return c.codeBetter
    if (s?.why === 'amount') return fill(c.codeNeedsAmount, { amount: formatPrice(s.amount, lang) })
    return s?.why === 'pieces' ? fill(c.codeNeedsPieces, { n: s.pieces }) : c.codeNotForThese
  }

  async function place(e) {
    e.preventDefault()
    if (placing || !lines.length) return
    setPlacing(true)
    setMessage('')
    try {
      const r = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, lang, items: lines.map((l) => ({ sku: l.sku, quantity: l.quantity })), code: coded?.offer ? coded.code : '', expectedTotal: total, checkoutId: checkoutId(), visit: currentVisit() }),
      })
      const data = await r.json().catch(() => ({}))
      if (r.status === 201) {
        placed.current = true
        cart.clear()
        saveCode('')
        try { window.localStorage.removeItem(ID_KEY) } catch { /* fine */ }
        router.push(`/${lang}/order/${data.number}?t=${data.token}`)
        return
      }
      if (data.errors) {
        setErrors(Object.fromEntries(Object.keys(data.errors).map((k) => [k, data.errors[k] || true])))
        // A code that can't be used (any more) comes off; the total shows it.
        if (data.errors.code) { saveCode(''); setCoded(null); setTyped(coded?.code || '') }
        const first = Object.keys(data.errors)[0]
        requestAnimationFrame(()=>document.getElementById(`co-${first}`)?.focus())
      } else if (data.problems) {
        for (const p of data.problems) cart.setQuantity(p.sku, p.available)
        setMessage(c.notAvailable)
        await loadDetails()
      } else if (data.total != null) {
        setMessage(c.pricesChanged)
        await loadDetails()
      } else {
        setMessage(data.message && r.status === 429 ? data.message : c.failed)
      }
    } catch {
      setMessage(c.failed)
    }
    setPlacing(false)
  }

  const describedBy = (key) => (errors[key] ? `co-${key}-error` : undefined)

  return (
    <form className="checkout" onSubmit={place} noValidate>
      <div className="checkout-main">
        <section className="sheet co-section">
          <h2>{c.contact}</h2>
          <Field id="co-name" label={c.name} error={err('name')}>
            <input id="co-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={Boolean(errors.name)} aria-describedby={describedBy('name')} required />
          </Field>
          <div className="co-row">
            <Field id="co-phone" label={c.phone} error={err('phone')} hint={c.phoneHint}>
              <input id="co-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="01xxxxxxxxx" value={form.phone} onChange={set('phone')} aria-invalid={Boolean(errors.phone)} aria-describedby={describedBy('phone')} required />
            </Field>
            <details className="extra-field" open={errors.phone2 || undefined}>
              <summary>{c.phone2}</summary>
            <Field id="co-phone2" label={c.phone2} error={err('phone2')}>
              <input id="co-phone2" className="input" type="tel" inputMode="tel" dir="ltr" value={form.phone2} onChange={set('phone2')} aria-invalid={Boolean(errors.phone2)} aria-describedby={describedBy('phone2')} />
            </Field></details>
          </div>
        </section>

        <section className="sheet co-section">
          <h2>{c.delivery}</h2>
          <div className="co-row">
            <Field id="co-governorate" label={c.governorate} error={err('governorate')}>
              <select id="co-governorate" className="input" value={form.governorate} onChange={set('governorate')} aria-invalid={Boolean(errors.governorate)} aria-describedby={describedBy('governorate')} required>
                <option value="">{c.chooseGovernorate}</option>
                {governorates.map((g) => <option key={g.name.en} value={g.name.en}>{pick(g.name, lang)} — {fee(g.price) ? formatPrice(fee(g.price), lang) : c.free}</option>)}
              </select>
            </Field>
            <Field id="co-area" label={c.area} error={err('area')}>
              <input id="co-area" className="input" autoComplete="address-level2" placeholder={c.areaPlaceholder} value={form.area} onChange={set('area')} aria-invalid={Boolean(errors.area)} aria-describedby={describedBy('area')} required />
            </Field>
          </div>
          {governorate?.estimate && <p className="eta" role="status">{governorate.estimate}</p>}
          <Field id="co-address" label={c.address} error={err('address')}>
            <textarea id="co-address" className="input" rows={2} autoComplete="street-address" placeholder={c.addressPlaceholder} value={form.address} onChange={set('address')} aria-invalid={Boolean(errors.address)} aria-describedby={describedBy('address')} required />
          </Field>
          <details className="extra-field"><summary>{c.notes}</summary>
          <Field id="co-notes" label={c.notes}>
            <input id="co-notes" className="input" placeholder={c.notesPlaceholder} value={form.notes} onChange={set('notes')} />
          </Field>
          </details>
          {/* Only robots fill this in. */}
          <input className="visually-hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={form.website} onChange={set('website')} />
        </section>

        <section className="sheet co-section">
          <h2 id="co-paymentMethod" tabIndex={-1}>{c.payment}</h2>
          <div className="pay-options" role="radiogroup" aria-labelledby="co-paymentMethod">
            <label className={`pay-option${form.paymentMethod === 'COD' ? ' selected' : ''}`}>
              <input type="radio" name="pay" value="COD" checked={form.paymentMethod === 'COD'} onChange={set('paymentMethod')} />
              <span><strong>{c.cod}</strong><span className="hint">{c.codText}</span></span>
            </label>
            {instapay && (
              <label className={`pay-option${form.paymentMethod === 'INSTAPAY' ? ' selected' : ''}`}>
                <input type="radio" name="pay" value="INSTAPAY" checked={form.paymentMethod === 'INSTAPAY'} onChange={set('paymentMethod')} />
                <span><strong>{c.instapay}</strong><span className="hint">{fill(c.instapayText, { total: formatPrice(total, lang), address: instapay })}</span></span>
              </label>
            )}
          </div>
          {form.paymentMethod === 'INSTAPAY' && (
            <Field id="co-reference" label={c.reference} error={err('reference')} hint={c.referenceHint}>
              <input id="co-reference" className="input mono" dir="ltr" value={form.reference} onChange={set('reference')} aria-invalid={Boolean(errors.reference)} aria-describedby={describedBy('reference')} />
            </Field>
          )}
          {errors.paymentMethod && <p className="field-error">{c.errors.paymentMethod}</p>}
        </section>
      </div>

      <aside className="sheet checkout-summary" aria-label={c.summary}>
        <h2>{c.summary}</h2>
        <ul className="co-lines">
          {lines.map((l) => (
            <li key={l.sku}>
              <span className="co-thumb" aria-hidden="true">
                {l.image ? <Image src={l.image} alt="" fill sizes="56px" /> : <GarmentArt kind={l.kind} color={l.colorHex} print={l.print} label="" />}
                <span className="co-qty">{l.quantity}</span>
              </span>
              <span className="co-line-name">{l.name}<span className="hint">{l.colorName} · {l.size === 'One size' ? dict.product.oneSize : l.size}</span></span>
              <span className="num">{formatPrice(l.total, lang)}</span>
            </li>
          ))}
        </ul>
        <div className="co-code">
          {coded?.offer ? (
            <div className="co-code-on">
              <p role="status" className={bag.code?.state === 'applied' ? undefined : 'field-error'}>{codeText()}</p>
              <button type="button" className="link-button" onClick={() => applyCode('')}>{c.removeCode}</button>
            </div>
          ) : (
            <Field id="co-code" label={c.code} error={codeError}>
              <div className="co-code-row">
                <input id="co-code" className="input mono" dir="ltr" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(e) => { setTyped(e.target.value); setErrors((er) => ({ ...er, code: undefined })); setCoded(null) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (normalizeCode(typed)) applyCode(normalizeCode(typed)) } }}
                  aria-invalid={Boolean(codeError)} aria-describedby={codeError ? 'co-code-error' : undefined} />
                <button type="button" className="btn btn-outline" disabled={!normalizeCode(typed)} onClick={() => applyCode(normalizeCode(typed))}>{c.applyCode}</button>
              </div>
            </Field>
          )}
        </div>
        <div className="summary-row small"><span>{c.subtotal}</span><span>{formatPrice(bag.subtotal, lang)}</span></div>
        <Discounts discounts={bag.discounts} lang={lang} />
        <div className="summary-row small"><span>{c.shipping}</span><span>{bag.freeShipping ? c.free : shipping == null ? <span className="hint">{c.shippingLater}</span> : formatPrice(shipping, lang)}</span></div>
        <div className="summary-row total"><span>{c.total}</span><strong>{formatPrice(total, lang)}</strong></div>
        {governorate && <div className="review-address" aria-live="polite">
          <b>{pick(governorate.name,lang)} · {form.area}</b>
          <div>{form.address}</div><bdi>{form.phone}</bdi>
          <button type="button" className="link-button" onClick={()=>document.getElementById('co-address').focus()}>{lang==='ar'?'عدّل العنوان':'Edit address'}</button>
        </div>}
        {message && <p className="form-message" role="alert">{message}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={placing || !lines.length}>{placing ? c.placing : c.place+(governorate?' · '+formatPrice(total,lang):'')}</button>
        {exchange && <p className="hint center">{exchange}</p>}
        <p className="hint center">{c.agree} <Link href={`/${lang}/policies`} className="text-link">{c.policies}</Link>.</p>
        <Link href={`/${lang}/cart`} className="text-link center-block">{c.backToCart}</Link>
      </aside>
    </form>
  )
}
