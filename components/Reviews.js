import Link from 'next/link'
import Image from 'next/image'
import { readJson, MEDIA_NAME } from '@/lib/storage.js'
import { pick, getDictionary } from '@/lib/i18n.js'
import { getSite } from '@/lib/source.js'
import ReviewForm from './ReviewForm.js'

// Published Judge.me reviews, from the corresponding Arena Shopify product pages.
// Keep the original wording. None of these reviews included a photo.
const quotes = [
  ['woman-wide-leg-sweat-pants','خامته حلوه اوى والفيت بتاعه جامد دا غير أنه مريح جدا ♥️♥️'],
  ['wide-leg-sweat-pants','ماتريال حلوه جدا و خفيفه اوي و موبرتش معايا'],
  ['pique-polo-t-shirt','خامه و فيت جامدين اوي بصراحه'],
  ['oversize-t-shirt','خامته جامده جداا'],
  ['pique-polo-t-shirt','تحفه و الخامه محترمه اوي']
]
// Those, and what customers wrote on the website that the shop showed
// (Arena → Website → Reviews), newest first.
function allReviews() {
  return [
    ...(getSite().reviews || []),
    ...quotes.map(([slug, text]) => ({ slug, text, stars: 5, from: 'Judge.me' })),
  ]
}
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n)

export function ReviewCount({ slug, lang }) {
  const reviews = allReviews().filter((r) => r.slug === slug)
  const count = reviews.length
  if (!count) return null
  const average = reviews.reduce((n, r) => n + r.stars, 0) / count
  const text = lang === 'ar' ? (count === 1 ? 'تقييم واحد' : `${count} تقييمات`) : `${count} ${count === 1 ? 'review' : 'reviews'}`
  return <p className="review-count">★ {average.toFixed(1)} <span>{text}</span></p>
}

export default function Reviews({ catalog, lang, slug, canWrite }) {
  const dict = getDictionary(lang)
  const ar = lang === 'ar'
  const products = new Map(catalog.products.map((p) => [p.slug, p]))
  const all = allReviews()
  const reviews = all.filter((r) => r.slug === slug)
  const photos = readJson('customer-photos.json')
  const approved = Array.isArray(photos)
    ? photos.filter((p) => p?.approved === true && p.slug === slug && MEDIA_NAME.test(p.file))
    : []
  const other = all.filter((r) => r.slug !== slug && products.has(r.slug)).slice(0, 8)

  function list(items, linked) {
    return <div className="voice-list">{items.map((r, i) => {
      const words = <>
        <span aria-label={`${r.stars}/5`}>{stars(r.stars)}</span>
        <blockquote dir="auto">{r.text}</blockquote>
        <small dir="auto">{[r.name, linked && pick(products.get(r.slug).name, lang), r.from, r.bought && dict.reviews.bought].filter(Boolean).join(' · ')}</small>
      </>
      return linked ? <Link key={i} href={`/${lang}/products/${r.slug}`}>{words}</Link> : <div key={i}>{words}</div>
    })}</div>
  }
  return (
    <section className="voices container">
      {approved.length > 0 && <>
        <h2>{ar ? 'أرينا على عملائنا' : 'Worn by you'}</h2>
        <div className="voice-list">{approved.map((p) => (
          <Link key={p.file} href={`/${lang}/products/${p.slug}`}>
            <Image width={240} height={300} src={`/media/${p.file}`} alt={pick(products.get(p.slug).name, lang)} />
          </Link>
        ))}</div>
      </>}
      <h2>{ar ? 'آراء العملاء' : 'Customer Reviews'}</h2>
      {reviews.length ? list(reviews, false) : <p>{dict.product.noReviews}</p>}
      {canWrite && <ReviewForm slug={slug} lang={lang} dict={dict.reviews} />}
      {other.length > 0 && <>
        <h3>{dict.product.otherReviews} ({other.length})</h3>
        {list(other, true)}
      </>}
    </section>
  )
}
