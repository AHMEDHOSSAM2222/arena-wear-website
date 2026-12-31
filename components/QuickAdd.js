'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useCart } from './CartProvider.js'
import { BagPlusIcon, CloseIcon } from './Icons.js'
import { pick } from '../lib/i18n.js'
import { track, contentsOf } from '../lib/pixel.js'
import { formatPrice } from '../lib/format.js'

export default function QuickAdd({ lang, name, slug, options }) {
  const dialog = useRef(null)
  const [color, choose] = useState(options.find(o => o.sizes.length))
  const cart = useCart()
  const ar = lang === 'ar'
  if (!color) return null
  return <>
    <button className="quick" aria-label={(ar ? 'إضافة سريعة ' : 'Quick add ') + name} onClick={() => dialog.current.showModal()}><BagPlusIcon width={19} height={19} /></button>
    <dialog className="picker" ref={dialog} aria-label={name} onClick={e => { if (e.target === dialog.current) dialog.current.close() }}>
      <div>
        <button className="icon-button dismiss" aria-label={ar ? 'إغلاق' : 'Close'} onClick={() => dialog.current.close()}><CloseIcon /></button>
        <div className="picker-title">
          {color.photo && <Image src={color.photo} width={88} height={110} alt="" />}
          <Link href={`/${lang}/products/${slug}`}>{name}</Link>
        </div>
        <p>{ar ? 'اللون' : 'Color'} · {pick(color.name, lang)}</p>
        <div className="options">{options.map(o => <button key={o.id} disabled={!o.sizes.length} aria-pressed={o.id === color.id} onClick={() => choose(o)}>{pick(o.name, lang)}</button>)}</div>
        <p>{ar ? 'اختار المقاس للإضافة للسلة' : 'Choose your size to add to bag'}</p>
        <div className="options">{color.sizes.map(v => {
          const full = cart.items.some(line => line.sku === v.sku && line.quantity >= v.stock)
          return <button key={v.sku} disabled={full} onClick={() => {
            cart.add(v.sku, 1, v.stock)
            track('AddToCart', contentsOf([{ slug, quantity: 1, price: v.price }], v.price))
            dialog.current.close()
          }}>{v.size}<small>{full ? (ar ? 'في السلة' : 'In bag') : formatPrice(v.price, lang)}</small></button>
        })}</div>
        <Link className="text-link" href={`/${lang}/products/${slug}`}>{ar ? 'تفاصيل المنتج' : 'View product details'}</Link>
      </div>
    </dialog>
  </>
}
