// The browser's part of the PHP website: first the small things around the
// page, then the parts made of components.

import { islandsOf, wake, wakeRest } from './islands.jsx'
import { cartState, openCart, startCart, watchCart } from './cart.jsx'
import { LOCALE_COOKIE } from '../../lib/i18n.js'
import { countItems } from '../../lib/cart.js'
import { track } from '../../lib/pixel.js'
import { tell } from '../../lib/visit-client.js'

const find = (selector) => document.querySelector(selector)
const path = window.location.pathname

// The line at the top takes turns.
const messages = [...document.querySelectorAll('.announcement p')]
if (messages.length > 1) {
  let shown = 0
  setInterval(() => {
    shown = (shown + 1) % messages.length
    messages.forEach((m, i) => {
      m.classList.toggle('shown', i === shown)
      m.setAttribute('aria-hidden', String(i !== shown))
    })
  }, 4000)
}

// The bar goes away while reading down and comes back on the way up.
const bar = find('.site-header')
let last = window.scrollY
window.addEventListener('scroll', () => {
  const y = window.scrollY
  if (Math.abs(y - last) <= 6 && y >= 60) return
  bar.classList.toggle('hidden', y >= 60 && y > last)
  last = y
}, { passive: true })

// The menu closes by its button, a tap beside it, or going somewhere.
const menu = find('#menu')
find('[aria-controls=menu]').addEventListener('click', () => menu.showModal())
menu.addEventListener('click', (e) => { if (e.target === menu || e.target.closest('a, .menu-close')) menu.close() })

// The chosen language is remembered for the next visit.
for (const link of document.querySelectorAll('.lang-switch')) {
  link.addEventListener('click', () => {
    document.cookie = `${LOCALE_COOKIE}=${link.lang}; path=/; max-age=31536000; samesite=lax`
    link.href = link.pathname + window.location.search
  })
}

find('.chat-note button')?.addEventListener('click', () => find('.chat-note').remove())

// The bag's button, with how many pieces are in it.
const bag = find('.cart-button')
const label = bag.getAttribute('aria-label')
watchCart(() => {
  const count = countItems(cartState().items)
  bag.querySelector('.cart-count')?.remove()
  bag.setAttribute('aria-label', count ? bag.dataset.withCount.replace('{n}', count) : label)
  if (count) bag.append(Object.assign(document.createElement('span'), { className: 'cart-count', textContent: count > 99 ? '99+' : count }))
})
bag.addEventListener('click', (e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && openCart()) e.preventDefault() })

// The customer's yes to their order, or their wish to cancel it.
for (const choice of document.querySelectorAll('[data-answer]')) {
  choice.addEventListener('click', async () => {
    const all = [...document.querySelectorAll('[data-answer]')]
    const problem = find('[data-problem]')
    problem.textContent = ''
    all.forEach((b) => { b.disabled = true })
    try {
      const r = await fetch('/api/orders/answer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: choice.dataset.code, answer: choice.dataset.answer }) })
      if (!r.ok && r.status !== 409) throw new Error()
      window.location.reload()
    } catch {
      problem.textContent = problem.dataset.problem
      all.forEach((b) => { b.disabled = false })
    }
  })
}

const islands = islandsOf(document)
wake(document, islands)
wakeRest(islands)
startCart()

// The visit is counted: each page, and the checkout.
function count() {
  tell('p')
  if (/\/checkout$/.test(path)) tell('c')
}
count()
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return
  count()
  track('PageView')
})
