'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { CART_KEY, sanitize, addItem, setQuantity, removeItem, countItems } from '../lib/cart.js'

// Keeps the cart (saved in this browser), and shows a short note when
// something is added.

const CartContext = createContext(null)

function save(items) {
  try { window.localStorage.setItem(CART_KEY, JSON.stringify(items)) } catch { /* private window: the cart lasts this visit */ }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([])
  const [ready, setReady] = useState(false)
  const [toast, setToast] = useState(null)
  const timer = useRef(null)
  const path=usePathname()
  useEffect(()=>{ clearTimeout(timer.current); setToast(null) },[path])

  useEffect(() => {
    let saved = null
    try { saved = window.localStorage.getItem(CART_KEY) } catch { /* not available */ }
    setItems(sanitize(saved))
    setReady(true)
    // The same cart in every tab.
    const onStorage = (e) => { if (e.key === CART_KEY) setItems(sanitize(e.newValue)) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = useCallback((change) => {
    setItems((current) => {
      const next = change(current)
      save(next)
      return next
    })
  }, [])

  const showToast = useCallback((note) => {
    clearTimeout(timer.current)
    setToast(note)
    timer.current = setTimeout(() => setToast(null), 4500)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  const value = {
    items,
    ready,
    count: countItems(items),
    addPair: (variants, note) => {
      update(list => variants.reduce((next, v) => addItem(next, v.sku, 1, v.stock), list))
      showToast(note)
    },
    add: (sku, quantity, stock, note) => {
      update((list) => addItem(list, sku, quantity, stock))
      if (note) showToast(note)
    },
    setQuantity: (sku, quantity, stock) => update((list) => setQuantity(list, sku, quantity, stock)),
    remove: (sku) => update((list) => removeItem(list, sku)),
    clear: () => update(() => []),
  }

  return (
    <CartContext.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast">
            <span>{toast.message}</span>
            {toast.href && <Link href={toast.href} className="toast-link" onClick={() => setToast(null)}>{toast.cta}</Link>}
          </div>
        )}
      </div>
    </CartContext.Provider>
  )
}

export function useCart() {
  const cart = useContext(CartContext)
  if (!cart) throw new Error('useCart must be used inside CartProvider')
  return cart
}
