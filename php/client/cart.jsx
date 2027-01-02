// The bag for the PHP website: components/CartProvider.js without React's
// provider, because each part of a page comes alive on its own here. The
// components use it under the same names.

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { CART_KEY, sanitize, fromLink, addItem, setQuantity, removeItem, countItems } from '../../lib/cart.js'
import { CloseIcon } from '../../components/Icons.js'
import { tell } from '../../lib/visit-client.js'

let state = { items: [], ready: false, isOpen: false }
const listeners = new Set()

export function watchCart(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const cartState = () => state

function set(change) {
  state = { ...state, ...change }
  for (const listener of [...listeners]) listener()
}

function save(items) {
  try { window.localStorage.setItem(CART_KEY, JSON.stringify(items)) } catch { /* private window: the cart lasts this page */ }
  set({ items })
}

function read() {
  try { return sanitize(window.localStorage.getItem(CART_KEY)) } catch { return [] }
}

// Once every part of the page has taken its place.
export function startCart() {
  // A link with a bag in it (the shop's message to someone who didn't
  // finish): the bag is that one.
  const url = new URL(window.location.href)
  const linked = fromLink(url.searchParams.get('bag'))
  if (linked.length) {
    save(linked)
    url.searchParams.delete('bag')
    window.history.replaceState(window.history.state, '', url)
  }
  set({ items: linked.length ? linked : read(), ready: true })
  // The same cart in every tab, and on a page that "back" brought back.
  window.addEventListener('storage', (e) => { if (e.key === CART_KEY) set({ items: sanitize(e.newValue) }) })
  window.addEventListener('pageshow', (e) => { if (e.persisted) set({ items: read(), isOpen: false }) })
}

export function openCart() {
  if (/\/(cart|checkout)\/?$/.test(window.location.pathname)) return false
  set({ isOpen: true })
  return true
}
const closeCart = () => set({ isOpen: false })

export function useCart() {
  const { items, ready, isOpen } = useSyncExternalStore(watchCart, cartState)
  // A component first looks as PHP wrote it, without the bag.
  const [awake, setAwake] = useState(false)
  useLayoutEffect(() => { setAwake(true) }, [])
  return {
    items, ready: ready && awake, isOpen, openCart, closeCart,
    count: countItems(items),
    add: (sku, quantity, stock, { showPanel = true } = {}) => {
      save(addItem(state.items, sku, quantity, stock))
      tell('a', { sku })
      if (showPanel) openCart()
    },
    setQuantity: (sku, quantity, stock) => save(setQuantity(state.items, sku, quantity, stock)),
    remove: (sku) => save(removeItem(state.items, sku)),
    clear: () => save([]),
  }
}

export function CartPanel({ lang, title, close, viewCart, children }) {
  const { isOpen, count } = useCart()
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
        <a className="text-link" href={`/${lang}/cart`}>{viewCart}</a>
      </div>
    </dialog>
  )
}
