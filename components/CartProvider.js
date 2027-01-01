'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { CART_KEY, sanitize, fromLink, addItem, setQuantity, removeItem, countItems } from '../lib/cart.js'
import { CloseIcon } from './Icons.js'
import { tell } from '../lib/visit-client.js'

const CartContext = createContext(null)

function save(items) {
  try { window.localStorage.setItem(CART_KEY, JSON.stringify(items)) } catch { /* private window: the cart lasts this visit */ }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([])
  const [ready, setReady] = useState(false)
  const [isOpen, setOpen] = useState(false)
  const path = usePathname()
  useEffect(() => { setOpen(false) }, [path])

  function openCart() {
    if (/\/(cart|checkout)\/?$/.test(path)) return false
    setOpen(true)
    return true
  }

  useEffect(() => {
    let saved = null
    try { saved = window.localStorage.getItem(CART_KEY) } catch { /* not available */ }
    // A link with a bag in it (the shop's message to someone who didn't
    // finish): the bag is that one.
    const url = new URL(window.location.href)
    const linked = fromLink(url.searchParams.get('bag'))
    if (linked.length) {
      save(linked)
      url.searchParams.delete('bag')
      window.history.replaceState(window.history.state, '', url)
    }
    setItems(linked.length ? linked : sanitize(saved))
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

  const value = {
    items,
    ready,
    count: countItems(items),
    isOpen,
    openCart,
    closeCart: () => setOpen(false),
    add: (sku, quantity, stock, { showPanel = true } = {}) => {
      update((list) => addItem(list, sku, quantity, stock))
      tell('a', { sku })
      if (showPanel) openCart()
    },
    setQuantity: (sku, quantity, stock) => update((list) => setQuantity(list, sku, quantity, stock)),
    remove: (sku) => update((list) => removeItem(list, sku)),
    clear: () => update(() => []),
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function CartPanel({ lang, title, close, viewCart, children }) {
  const { isOpen, closeCart, count } = useCart()
  const panel = useRef(null)
  useEffect(() => {
    if (isOpen) panel.current.showModal()
    else panel.current.close()
  }, [isOpen])

  return (
    <dialog ref={panel} className="drawer cart-panel" aria-labelledby="cart-title" onClose={closeCart}
      onClick={(e) => { if (e.target === panel.current || e.target.closest('a')) closeCart() }}>
      <div className="drawer-content">
        <div className="drawer-head">
          <h2 id="cart-title">{title} ({count})</h2>
          <button className="icon-button" aria-label={close} onClick={closeCart}><CloseIcon /></button>
        </div>
        {isOpen && children}
        <Link className="text-link" href={`/${lang}/cart`}>{viewCart}</Link>
      </div>
    </dialog>
  )
}

export function useCart() {
  const cart = useContext(CartContext)
  if (!cart) throw new Error('useCart must be used inside CartProvider')
  return cart
}
