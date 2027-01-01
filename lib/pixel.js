// The Meta (Facebook and Instagram) Pixel: what the website tells it, so
// ads can be measured. It only runs when Arena sent a Pixel ID (Website →
// Connection); otherwise every call here does nothing. The names match the
// product feed (feed.js), so ads can show what was looked at: a piece by
// its SKU ('product'), a whole product by its web address
// ('product_group'). Prices are in Egyptian pounds.

export const CURRENCY = 'EGP'

export function track(event, data = {}, eventID = undefined) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return
  window.fbq('track', event, data, eventID ? { eventID } : undefined)
}

// { content_ids, contents, num_items, value, currency } for lines of
// { sku, quantity }.
export function contentsOf(lines, value) {
  return {
    content_type: 'product',
    content_ids: lines.map((l) => l.sku),
    contents: lines.map((l) => ({ id: l.sku, quantity: l.quantity })),
    num_items: lines.reduce((n, l) => n + l.quantity, 0),
    value: Math.round(Number(value) * 100) / 100,
    currency: CURRENCY,
  }
}

// A whole order: the same from the browser (MetaPixel.js) and from the
// server (conversions.js).
export function purchaseOf(order) {
  return {
    content_type: 'product',
    content_ids: order.items.map((l) => l.sku),
    contents: order.items.map((l) => ({ id: l.sku, quantity: l.quantity, item_price: l.price })),
    num_items: order.items.reduce((n, l) => n + l.quantity, 0),
    value: order.total,
    currency: CURRENCY,
  }
}

// The Pixel's own loader, word for word as Meta gives it, with the ID.
export function pixelLoader(id) {
  if (!/^\d{5,20}$/.test(String(id || ''))) return ''
  return "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};"
    + "if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;"
    + "t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');"
    + `fbq('init','${id}');fbq('track','PageView');`
}
