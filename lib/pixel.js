// The Meta (Facebook and Instagram) Pixel: what the website tells it, so
// ads can be measured. It only runs when Arena sent a Pixel ID (Website →
// Connection); otherwise every call here does nothing. Products are named
// by their web address (slug), prices are in Egyptian pounds.

export const CURRENCY = 'EGP'

export function track(event, data = {}, eventID = undefined) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return
  window.fbq('track', event, data, eventID ? { eventID } : undefined)
}

// { content_ids, contents, num_items, value, currency } for lines of
// { slug, quantity, price }.
export function contentsOf(lines, value) {
  const bySlug = new Map()
  for (const l of lines) bySlug.set(l.slug, (bySlug.get(l.slug) || 0) + l.quantity)
  return {
    content_type: 'product',
    content_ids: [...bySlug.keys()],
    contents: [...bySlug].map(([id, quantity]) => ({ id, quantity })),
    num_items: lines.reduce((n, l) => n + l.quantity, 0),
    value: Math.round(Number(value) * 100) / 100,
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
