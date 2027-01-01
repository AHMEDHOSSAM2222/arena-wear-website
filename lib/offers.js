// The shop's offers and discount codes (Arena → Website → Offers), and
// what they take off a bag. One set of rules, used by the bag and the
// checkout in the browser, and again by the website when the order is
// placed (orders.js), so what the customer sees is what they pay.
//
// An offer, as Arena sends it:
//
//   { id, type, name: { en, ar }, code, ... }
//
//   BUNDLE    a price for pieces bought together: `price` for `groups`
//             [{ quantity, products: [slug] }]. "2 hoodies for 1,500" is
//             one group of 2; "hoodie + tee for 1,200" is two groups of 1.
//             Always by itself (no code), as many times as the bag allows.
//   PERCENT   `value` % off      | of `products` (none listed: everything),
//   AMOUNT    `value` pounds off | once `minAmount` and `minPieces` are met
//   SHIPPING  free shipping      |
//
// Without a code it counts by itself. With one the customer types it at
// checkout; it may have a `usageLimit` and be `once` per customer.
//
// At most one PERCENT or AMOUNT counts: the one that takes off the most.
// Unless it `combines`, it isn't added to bundles: the customer gets
// whichever is better. Free shipping is added to anything.

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

export const OFFER_TYPES = ['BUNDLE', 'PERCENT', 'AMOUNT', 'SHIPPING']

// A code however it was typed: "wel come" -> "WELCOME".
export const normalizeCode = (value) => String(value ?? '').normalize('NFKC').replace(/\s+/g, '').toUpperCase().slice(0, 40)

export function isRunning(offer, now = Date.now()) {
  if (offer.startsAt && now < Date.parse(offer.startsAt)) return false
  if (offer.endsAt && now >= Date.parse(offer.endsAt)) return false
  return true
}

// The offers that count by themselves now, and the one a code opens.
export const automaticOffers = (offers, now) => (offers || []).filter((o) => !o.code && isRunning(o, now))
export function offerByCode(offers, code, now) {
  const wanted = normalizeCode(code)
  return (wanted && (offers || []).find((o) => o.code === wanted && isRunning(o, now))) || null
}

const isFor = (offer, slug) => !offer.products?.length || offer.products.includes(slug)

// The offers a product's page names: those it is part of.
export const offersFor = (offers, slug, now) => automaticOffers(offers, now).filter((o) => (
  o.type === 'BUNDLE' ? o.groups.some((g) => g.products.includes(slug)) : isFor(o, slug)))

// ---------- Bundles ----------

// One more of this bundle out of the pieces left, dearest first; null when
// they aren't enough or it would save nothing.
function takeBundle(offer, left) {
  const next = left.map((u) => ({ ...u }))
  const units = []
  for (const group of offer.groups) {
    let need = group.quantity
    for (const u of next) {
      while (need > 0 && u.count > 0 && group.products.includes(u.slug)) {
        u.count -= 1
        need -= 1
        units.push({ slug: u.slug, price: u.price })
      }
    }
    if (need > 0) return null
  }
  const full = units.reduce((n, u) => n + u.price, 0)
  const saving = round2(full - offer.price)
  return saving > 0 ? { offer, units, full, saving, left: next } : null
}

// The bundles that together save the most. Every mix is tried (up to a
// limit no real bag reaches), the one saving most first.
const MAX_TRIES = 4000
function bestBundles(offers, units) {
  const bundles = offers.filter((o) => o.type === 'BUNDLE')
    .map((offer) => ({ offer, first: takeBundle(offer, units) }))
    .filter((b) => b.first)
    .sort((a, b) => b.first.saving - a.first.saving)
    .map((b) => b.offer)
  let best = { saving: 0, uses: [] }
  let tries = 0
  const search = (from, left, uses, saving) => {
    if (saving > best.saving + 0.001) best = { saving, uses }
    for (let i = from; i < bundles.length && tries < MAX_TRIES; i += 1) {
      tries += 1
      const use = takeBundle(bundles[i], left)
      if (use) search(i, use.left, [...uses, use], round2(saving + use.saving))
    }
  }
  search(0, units, [], 0)
  return best
}

// ---------- The whole bag ----------

// What `offer` is counted on: the pieces it is for, less what bundles
// already took off them.
function baseOf(offer, lines, uses) {
  let pieces = 0
  let amount = 0
  for (const l of lines) {
    if (!isFor(offer, l.slug)) continue
    pieces += l.quantity
    amount += l.price * l.quantity
  }
  for (const use of uses) {
    for (const u of use.units) if (isFor(offer, u.slug)) amount -= use.saving * (u.price / use.full)
  }
  return { pieces, amount: round2(Math.max(0, amount)) }
}

// What is still missing for an offer to count; null when nothing is.
function missing(offer, base) {
  if (!base.pieces) return { why: 'products' }
  if (base.pieces < (offer.minPieces || 0)) return { why: 'pieces', pieces: offer.minPieces - base.pieces }
  if (base.amount < (offer.minAmount || 0)) return { why: 'amount', amount: round2(offer.minAmount - base.amount) }
  return null
}

// Percentages come to whole pounds: most customers pay in cash.
const takenOff = (offer, base) => Math.min(base.amount, offer.type === 'PERCENT' ? Math.round(base.amount * offer.value / 100) : offer.value)

// What a bag comes to. `lines`: [{ slug, price, quantity }] that can be
// bought; `offers`: the automatic ones; `coded`: the offer of the code the
// customer typed, if any. Returns
//
//   { subtotal, discounts: [{ id, name, code, amount }], discount, total,
//     freeShipping, code, shippingNeeds }
//
// `total` is without shipping. `code` says what became of the typed code:
// { state: 'applied' }, { state: 'better' } (the other offers take off
// more), or { state: 'needs', why, pieces | amount }. `shippingNeeds` is
// what is missing for the nearest free-shipping offer.
export function priceBag(lines, offers = [], coded = null) {
  const subtotal = round2(lines.reduce((n, l) => n + l.price * l.quantity, 0))
  const classes = new Map()
  for (const l of lines) {
    const key = `${l.slug}|${l.price}`
    const u = classes.get(key) || { slug: l.slug, price: l.price, count: 0 }
    u.count += l.quantity
    classes.set(key, u)
  }
  const units = [...classes.values()].sort((a, b) => b.price - a.price)
  const bundles = bestBundles(offers, units)

  let best = { saving: bundles.saving, uses: bundles.uses, off: null, amount: 0 }
  let codeNeeds = null
  const moneyOff = [...(coded ? [coded] : []), ...offers].filter((o) => o.type === 'PERCENT' || o.type === 'AMOUNT')
  for (const offer of moneyOff) {
    const uses = offer.combines ? bundles.uses : []
    const base = baseOf(offer, lines, uses)
    const needs = missing(offer, base)
    if (needs) {
      if (offer === coded) codeNeeds = needs
      continue
    }
    const amount = round2(takenOff(offer, base))
    const saving = round2(amount + (offer.combines ? bundles.saving : 0))
    // The same saving: the customer's own code is the one that counts.
    if (amount > 0 && (saving > best.saving + 0.001 || (offer === coded && saving >= best.saving - 0.001))) best = { saving, uses, off: offer, amount }
  }

  const discounts = []
  for (const use of best.uses) {
    const same = discounts.find((d) => d.id === use.offer.id)
    if (same) same.amount = round2(same.amount + use.saving)
    else discounts.push({ id: use.offer.id, name: use.offer.name, code: null, amount: use.saving })
  }
  if (best.off) discounts.push({ id: best.off.id, name: best.off.name, code: best.off.code || null, amount: best.amount })
  const discount = round2(discounts.reduce((n, d) => n + d.amount, 0))

  // Free shipping, on what is left after the discounts.
  let freeShipping = null
  let shippingNeeds = null
  for (const offer of [...(coded ? [coded] : []), ...offers].filter((o) => o.type === 'SHIPPING')) {
    const base = baseOf(offer, lines, best.uses)
    if (best.off) base.amount = round2(Math.max(0, base.amount - best.amount))
    const needs = missing(offer, base)
    if (!needs) {
      freeShipping ||= { id: offer.id, name: offer.name, code: offer.code || null }
    } else if (offer === coded) codeNeeds = needs
    else if (!shippingNeeds && needs.why !== 'products') {
      shippingNeeds = { ...needs, have: needs.why === 'pieces' ? base.pieces : base.amount, of: needs.why === 'pieces' ? offer.minPieces : offer.minAmount }
    }
  }

  let code = null
  if (coded) {
    const counted = best.off === coded || freeShipping?.id === coded.id
    code = counted ? { state: 'applied' } : codeNeeds ? { state: 'needs', ...codeNeeds } : { state: 'better' }
  }
  return {
    subtotal, discounts, discount, total: round2(subtotal - discount),
    freeShipping, shippingNeeds: freeShipping ? null : shippingNeeds, code,
  }
}
