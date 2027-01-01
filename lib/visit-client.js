// What the browser tells the website about a visit (see visits.js). The
// visitor and visit numbers are random and mean nothing anywhere else.

const KEY = 'arena-visit'
const AWAY_MS = 30 * 60 * 1000
let memory = null // where the browser keeps nothing (a private window)

function newId() {
  const bytes = window.crypto.getRandomValues(new Uint8Array(12))
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// This visit: the one going on, or a new one after half an hour away.
export function currentVisit() {
  let saved = memory
  try { saved = JSON.parse(window.localStorage.getItem(KEY)) || memory } catch { /* not available */ }
  const now = Date.now()
  const first = !saved?.s || !saved?.v || now - (saved.at || 0) > AWAY_MS
  const visit = { v: saved?.v || newId(), s: first ? newId() : saved.s, at: now }
  memory = visit
  try { window.localStorage.setItem(KEY, JSON.stringify(visit)) } catch { /* not available */ }
  return { v: visit.v, s: visit.s, first }
}

// e: 'p' a page, 'a' added to the bag ({ sku }), 'c' the checkout.
export function tell(e, extra = {}) {
  if (typeof window === 'undefined' || navigator.webdriver) return
  try {
    const { v, s, first } = currentVisit()
    const body = JSON.stringify({
      v, s, e, path: window.location.pathname, ...extra,
      ...(first ? { first, referrer: document.referrer, query: window.location.search } : {}),
    })
    if (!navigator.sendBeacon?.('/api/visit', new Blob([body], { type: 'application/json' }))) {
      fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
    }
  } catch { /* counting never gets in the customer's way */ }
}
