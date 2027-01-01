import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { storageDir, writeFileAtomic } from './storage.js'
import { normalizePhone } from './phone.js'

// What customers write about a product. It waits here
// (storage/reviews/<id>.json) until Arena collects it; the shop reads it
// there and shows it (Website → Reviews), and it comes back with the
// catalog (site.reviews). Nothing shows before that.

const MOST = 2000
export const REVIEW_ID = /^[a-f0-9]{24}$/
const dir = () => path.join(storageDir(), 'reviews')
const clean = (v, max) => String(v ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const names = () => { try { return fs.readdirSync(/*turbopackIgnore: true*/ dir()).filter((n) => n.endsWith('.json')) } catch { return [] } }

export class ReviewError extends Error {
  constructor(errors) { super('Some details are missing or not right'); this.errors = errors }
}

export function saveReview(catalog, input = {}, now = new Date()) {
  const errors = {}
  const product = catalog.products.find((p) => p.slug === input.slug)
  if (!product) errors.slug = 'slug'
  const stars = Number(input.stars)
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) errors.stars = 'stars'
  const name = clean(input.name, 60)
  if (name.length < 2) errors.name = 'name'
  const text = String(input.text ?? '').replace(/[\x00-\x09\x0b-\x1f\x7f]/g, ' ').trim().slice(0, 1000)
  if (text.length < 3) errors.text = 'text'
  const phone = input.phone ? normalizePhone(input.phone) : null
  if (input.phone && !phone) errors.phone = 'phone'
  if (Object.keys(errors).length) throw new ReviewError(errors)
  if (names().length >= MOST) throw new Error('Too many reviews are waiting')
  const review = {
    id: crypto.randomBytes(12).toString('hex'), slug: product.slug, productName: product.name.en,
    stars, name, text, phone, lang: input.lang === 'ar' ? 'ar' : 'en', writtenAt: now.toISOString(),
  }
  writeFileAtomic(path.join(dir(), `${review.id}.json`), JSON.stringify(review))
  return review
}

// The ones Arena doesn't have yet, oldest first; gone once it says it has them.
export function reviewsForArena(limit = 100) {
  return names().map((n) => { try { return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ path.join(dir(), n), 'utf8')) } catch { return null } })
    .filter(Boolean).sort((a, b) => a.writtenAt.localeCompare(b.writtenAt)).slice(0, limit)
}
export function removeReviews(ids = []) {
  let done = 0
  for (const id of Array.isArray(ids) ? ids : []) {
    if (!REVIEW_ID.test(String(id))) continue
    try { fs.unlinkSync(/*turbopackIgnore: true*/ path.join(dir(), `${id}.json`)); done += 1 } catch { /* gone already */ }
  }
  return done
}
