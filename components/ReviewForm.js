'use client'

import { useState } from 'react'

// A customer writes about a product (app/api/reviews). The shop reads it
// before it shows.
export default function ReviewForm({ slug, lang, dict }) {
  const [form, setForm] = useState({ stars: 0, name: '', text: '', phone: '', website: '' })
  const [errors, setErrors] = useState({})
  const [state, setState] = useState('') // '', 'sending', 'sent', or what went wrong
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: key === 'stars' ? Number(e.target.value) : e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }
  async function send(e) {
    e.preventDefault()
    if (state === 'sending') return
    setState('sending')
    try {
      const r = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, slug, lang }) })
      const data = await r.json().catch(() => ({}))
      if (r.status === 201) { setState('sent'); return }
      setErrors(data.errors || {})
      setState(data.errors ? '' : r.status === 429 ? dict.tooMany : dict.failed)
      const first = ['stars', 'text', 'name', 'phone'].find((k) => data.errors?.[k])
      if (first) document.getElementById(first === 'stars' ? 'rv-star-5' : `rv-${first}`)?.focus()
    } catch { setState(dict.failed) }
  }
  if (state === 'sent') return <p className="sheet review-sent" role="status">{dict.thanks}</p>

  const field = (key, input, hint) => (
    <div className={`co-field${errors[key] ? ' has-error' : ''}`}>
      <label htmlFor={`rv-${key}`}>{dict[key]}</label>
      {input({ id: `rv-${key}`, className: 'input', value: form[key], onChange: set(key), 'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] || hint ? `rv-${key}-note` : undefined })}
      {(errors[key] || hint) && <p id={`rv-${key}-note`} className={errors[key] ? 'field-error' : 'hint'}>{errors[key] ? dict.errors[key] : hint}</p>}
    </div>
  )
  return (
    <details className="review-form">
      <summary className="btn btn-outline">{dict.write}</summary>
      <form className="sheet" onSubmit={send} noValidate>
        <fieldset>
          <legend>{dict.stars}</legend>
          <div className="star-pick">
            {[5, 4, 3, 2, 1].map((n) => (
              <span key={n}>
                <input type="radio" id={`rv-star-${n}`} name="stars" value={n} checked={form.stars === n} onChange={set('stars')} />
                <label htmlFor={`rv-star-${n}`}><span aria-hidden="true">★</span><span className="visually-hidden">{n}/5</span></label>
              </span>
            ))}
          </div>
          {errors.stars && <p className="field-error">{dict.errors.stars}</p>}
        </fieldset>
        {field('text', (p) => <textarea rows={3} maxLength={1000} {...p} />)}
        <div className="co-row">
          {field('name', (p) => <input maxLength={60} autoComplete="name" {...p} />)}
          {field('phone', (p) => <input type="tel" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="01xxxxxxxxx" {...p} />, dict.phoneHint)}
        </div>
        {/* Only robots fill this in. */}
        <input className="visually-hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={form.website} onChange={set('website')} />
        {state && state !== 'sending' && <p className="form-message" role="alert">{state}</p>}
        <button type="submit" className="btn btn-primary" disabled={state === 'sending'}>{state === 'sending' ? dict.sending : dict.send}</button>
      </form>
    </details>
  )
}
