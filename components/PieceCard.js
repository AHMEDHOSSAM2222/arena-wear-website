'use client'

import { useState } from 'react'
import Link from 'next/link'
import Figure from './Figure.js'
import { useCart } from './CartProvider.js'
import { track, contentsOf } from '../lib/pixel.js'

const SIZES = '(min-width: 1100px) 25vw, (min-width: 750px) 33vw, 50vw'

// A piece in a list: its photo, name and price, and its sizes, each added to
// the bag with one tap. The dots change the colour the photo and sizes are of.
export default function PieceCard({ lang, slug, name, looks, first, available, dict, price, children }) {
  const cart = useCart()
  const [id, setId] = useState(first)
  const look = looks.find((l) => l.id === id)
  const href = `/${lang}/products/${slug}`

  function add(size) {
    if (cart.items.some((l) => l.sku === size.sku && l.quantity >= size.stock)) return cart.openCart()
    cart.add(size.sku, 1, size.stock)
    track('AddToCart', contentsOf([{ sku: size.sku, quantity: 1 }], size.price))
  }

  return (
    <article className={`card${available ? '' : ' sold-out'}`}>
      <Link href={href} className="card-pic" tabIndex={-1} aria-hidden="true">
        <Figure key={id} picture={look.front} art={look.art} label="" sizes={SIZES} />
        {look.back && <Figure key={`${id}-back`} picture={look.back} label="" sizes={SIZES} className="other" />}
        {!available && <span className="tag">{dict.soldOut}</span>}
      </Link>
      <div className="card-text">
        <h3 dir="auto"><Link href={href}>{name}</Link></h3>
        <p className="card-color">{look.name}</p>
        {price}
        {children}
      </div>
      {available && (
        <div className="card-sizes" role="group" aria-label={`${dict.size}, ${name}`}>
          {look.sizes.map((s) => (
            <button key={s.size} type="button" disabled={s.stock < 1 || !cart.ready} className={s.stock < 1 ? 'gone' : undefined}
              aria-label={s.add} onClick={() => add(s)}>{s.label}</button>
          ))}
        </div>
      )}
      {looks.length > 1 && (
        <div className="dots" role="group" aria-label={dict.color}>
          {looks.map((l) => (
            <button key={l.id} type="button" aria-pressed={l.id === id} aria-label={l.name} onClick={() => setId(l.id)}>
              <span style={{ backgroundColor: l.hex }} />
            </button>
          ))}
        </div>
      )}
    </article>
  )
}
