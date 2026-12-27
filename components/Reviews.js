import Link from 'next/link'
import Image from 'next/image'
import { readJson, MEDIA_NAME } from '@/lib/storage.js'
import { pick, getDictionary } from '@/lib/i18n.js'

// Published Judge.me reviews, from the corresponding Arena Shopify product pages.
// Keep the original wording. None of these reviews included a photo.
const quotes = [
  ['woman-wide-leg-sweat-pants','خامته حلوه اوى والفيت بتاعه جامد دا غير أنه مريح جدا ♥️♥️'],
  ['wide-leg-sweat-pants','ماتريال حلوه جدا و خفيفه اوي و موبرتش معايا'],
  ['pique-polo-t-shirt','خامه و فيت جامدين اوي بصراحه'],
  ['oversize-t-shirt','خامته جامده جداا'],
  ['pique-polo-t-shirt','تحفه و الخامه محترمه اوي']
]
export function ReviewCount({ slug, lang }) {
  const count = quotes.filter(([id]) => id === slug).length
  if (!count) return null
  const text = lang === 'ar' ? (count === 1 ? 'تقييم واحد' : `${count} تقييمات`) : `${count} ${count === 1 ? 'review' : 'reviews'}`
  return <p className="review-count">★ 5.0 <span>{text}</span></p>
}

export default function Reviews({ catalog, lang, slug }) {
  const dict = getDictionary(lang).product
  const ar = lang === 'ar'
  const products = new Map(catalog.products.map((p) => [p.slug, p]))
  const reviews = quotes.filter(([id]) => id === slug)
  const photos = readJson('customer-photos.json')
  const approved = Array.isArray(photos)
    ? photos.filter((p) => p?.approved === true && p.slug === slug && MEDIA_NAME.test(p.file))
    : []
  const other = quotes.filter(([id]) => id !== slug && products.has(id))

  function list(items) {
    return <div className="voice-list">{items.map(([id, quote]) => (
      <Link key={quote} href={`/${lang}/products/${id}`}>
        <span aria-label="5/5">★★★★★</span>
        <blockquote dir="auto" lang="ar">{quote}</blockquote>
        <small dir="auto">{pick(products.get(id).name, lang)} · Judge.me</small>
      </Link>
    ))}</div>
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
      {reviews.length ? list(reviews) : <p>{dict.noReviews}</p>}
      {other.length > 0 && <>
        <h3>{dict.otherReviews} ({other.length})</h3>
        {list(other)}
      </>}
    </section>
  )
}
