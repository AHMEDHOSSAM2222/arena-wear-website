'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { tell } from '../lib/visit-client.js'

// Counts the visit: each page the visitor opens, and the checkout.
export default function Visits() {
  const pathname = usePathname()
  const last = useRef(null)
  useEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    tell('p')
    if (/\/checkout$/.test(pathname)) tell('c')
  }, [pathname])
  return null
}
