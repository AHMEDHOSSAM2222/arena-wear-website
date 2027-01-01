// The cart lives in the customer's browser: a list of { sku, quantity }.
// Prices and stock are always read fresh from the catalog, so the cart
// never shows an old price. These are plain functions; CartProvider keeps
// the list and saves it.

export const CART_KEY = 'arena-cart-v1'
export const MAX_PER_LINE = 20

const whole = (n) => (Number.isFinite(Number(n)) ? Math.floor(Number(n)) : 0)
const cap = (quantity, stock) => {
  let q = Math.min(whole(quantity), MAX_PER_LINE)
  if (stock != null) q = Math.min(q, Math.max(0, whole(stock)))
  return q
}

// Whatever was saved, made safe: known shape, whole quantities from 1 up,
// one line per piece.
export function sanitize(raw) {
  let list = raw
  if (typeof raw === 'string') {
    try { list = JSON.parse(raw) } catch { list = [] }
  }
  if (!Array.isArray(list)) return []
  const out = []
  for (const item of list) {
    const sku = typeof item?.sku === 'string' ? item.sku.trim() : ''
    const quantity = cap(item?.quantity)
    if (!sku || quantity < 1) continue
    const same = out.find((l) => l.sku === sku)
    if (same) same.quantity = cap(same.quantity + quantity)
    else out.push({ sku, quantity })
  }
  return out
}

// The bag written in a link: "SKU:2,SKU:1".
export const fromLink = (text) => sanitize(String(text || '').slice(0, 2000).split(',').map((part) => {
  const at = part.lastIndexOf(':')
  return { sku: part.slice(0, at), quantity: part.slice(at + 1) }
}).filter((l) => l.sku))

// Adds pieces; never more than the stock (when known) or MAX_PER_LINE.
export function addItem(items, sku, quantity = 1, stock = null) {
  const existing = items.find((l) => l.sku === sku)
  const wanted = (existing?.quantity || 0) + whole(quantity)
  const next = cap(wanted, stock)
  if (next < 1) return items.filter((l) => l.sku !== sku)
  if (existing) return items.map((l) => (l.sku === sku ? { ...l, quantity: next } : l))
  return [...items, { sku, quantity: next }]
}

export function setQuantity(items, sku, quantity, stock = null) {
  const next = cap(quantity, stock)
  if (next < 1) return removeItem(items, sku)
  return items.map((l) => (l.sku === sku ? { ...l, quantity: next } : l))
}

export const removeItem = (items, sku) => items.filter((l) => l.sku !== sku)

export const countItems = (items) => items.reduce((n, l) => n + l.quantity, 0)

// The cart's lines with what the catalog says now. A piece that no longer
// exists is marked unavailable; one with less stock than wanted is
// lowered to the stock.
export function priceLines(items, details) {
  return items.map((line) => {
    const d = details[line.sku]
    if (!d || d.stock < 1) return { ...line, ...(d || {}), available: false, total: 0 }
    const quantity = Math.min(line.quantity, d.stock)
    return { ...d, ...line, quantity, lowered: quantity < line.quantity, available: true, total: quantity * d.price }
  })
}

export const subtotal = (lines) => lines.reduce((n, l) => n + (l.available ? l.total : 0), 0)
