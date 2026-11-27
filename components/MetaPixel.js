'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { track } from '../lib/pixel.js'

// A PageView for each page the visitor moves to inside the website. (The
// first page's is sent by the loader in the layout.)
export default function MetaPixel() {
  const pathname = usePathname()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    track('PageView')
  }, [pathname])
  return null
}

// Purchase, once per order: on the thank-you page, the first time it opens
// in this browser.
export function PurchaseEvent({ order }) {
  useEffect(() => {
    const key = `arena-pixel-purchase-${order.number}`
    try { if (window.localStorage.getItem(key)) return } catch { /* private window: send it */ }
    track('Purchase', {
      content_type: 'product',
      content_ids: [...new Set(order.items.map((l) => l.slug))],
      contents: order.items.map((l) => ({ id: l.slug, quantity: l.quantity, item_price: l.price })),
      num_items: order.items.reduce((n, l) => n + l.quantity, 0),
      value: order.total,
      currency: 'EGP',
    }, order.number)
    try { window.localStorage.setItem(key, '1') } catch { /* fine */ }
  }, [order])
  return null
}
