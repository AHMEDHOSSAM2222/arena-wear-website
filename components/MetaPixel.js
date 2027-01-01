'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { track, purchaseOf } from '../lib/pixel.js'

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
// in this browser. The server tells Meta too (lib/conversions.js), with the
// same event ID, so Meta counts it once.
export function PurchaseEvent({ order }) {
  useEffect(() => {
    const key = `arena-pixel-purchase-${order.number}`
    try { if (window.localStorage.getItem(key)) return } catch { /* private window: send it */ }
    track('Purchase', purchaseOf(order), order.number)
    try { window.localStorage.setItem(key, '1') } catch { /* fine */ }
  }, [order])
  return null
}
