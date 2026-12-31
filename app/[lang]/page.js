import Link from 'next/link'
import Image from 'next/image'
import Intro from '@/components/Intro.js'
import { Price, ProductGrid, posterOf } from '@/components/ProductCard.js'
import { pick, getDictionary } from '@/lib/i18n.js'
import { isInStock, productBySlug, defaultColor, photosFor, parseFilters, filterProducts, sortProducts } from '@/lib/catalog.js'
import { cutout } from '@/lib/cutout.js'
import { getCatalog, getSite } from '@/lib/source.js'
import { collectionOrder } from '@/lib/store-copy.js'
import { pageMeta } from '@/lib/seo.js'

// The home page: posters pasted on a street wall. The three big ones, the
// season's pieces, the banners from Arena, and one poster again and again.

// The photos picked for the big posters: the piece, and which of its photos.
// When one isn't there any more, the season's next piece takes its place.
const PICKED = [['burgundy-quarter-zipper-sweatshirt', 3], ['off-white-round-hoodie', 1], ['burgundy-round-hoodie', 4]]

async function bigPosters(catalog, pieces) {
  const found = await Promise.all(PICKED.map(async ([slug, index]) => {
    const product = productBySlug(catalog, slug)
    const cut = product && isInStock(product) && await cutout(photosFor(product, defaultColor(product))[index])
    return cut ? { product, cut } : null
  }))
  const spare = []
  for (const product of pieces.filter(isInStock)) {
    if (found.filter(Boolean).length + spare.length >= found.length) break
    if (found.some((f) => f?.product === product)) continue
    const { front } = await posterOf(product, catalog)
    if (front?.cut) spare.push({ product, cut: front.cut })
  }
  return found.map((f) => f || spare.shift() || null)
}

export async function generateMetadata({ params }) {
  const { lang } = await params
  return pageMeta(lang, '', { title: { absolute: 'Arena Wear' }, description: getDictionary(lang).meta.description })
}

function BigPoster({ piece, lang, className, children, preload }) {
  const { product, cut } = piece
  return (
    <Link href={`/${lang}/products/${product.slug}`} className={`poster ${className}`} aria-label={pick(product.name, lang)}>
      <span className="poster-sheet">
        {children}
        <Image src={cut.src} width={cut.width} height={cut.height} alt="" sizes="(min-width: 750px) 50vw, 90vw" preload={preload} />
      </span>
      <span className="sticker"><Price product={product} lang={lang} /></span>
    </Link>
  )
}

export default async function Home({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const catalog = getCatalog()
  const site = getSite()

  const season = catalog.collections.find((c) => c.slug === 'winter-26')
    || catalog.collections.find((c) => /winter/i.test(`${c.slug} ${c.name.en}`)) || catalog.collections[0]
  const seasonPage = season ? `/${lang}/collections/${season.slug}` : `/${lang}/shop`
  const winter = /winter/i.test(`${season?.slug} ${season?.name.en}`)
  const pieces = filterProducts(catalog, { ...parseFilters({}), collection: season?.slug || null })
  const ordered = sortProducts(collectionOrder(pieces, season?.slug), 'featured')
  const [first, second, repeated] = await bigPosters(catalog, ordered)
  // What the first banner from Arena says (Website → Banners) goes on the
  // black poster; its picture, like the others', on the wall further down.
  const banners = site.banners || []
  const says = banners[0] || {}
  const words = (
    <span className="hero-words" aria-hidden="true">{dict.home.poster.map((word) => <span key={word}>{word}</span>)}</span>
  )

  return (
    <>
      <Intro label={dict.home.enter} />
      <h1 className="visually-hidden">Arena Wear</h1>
      <section className={`hero${second ? '' : ' without-second'}`}>
        {first ? <BigPoster piece={first} lang={lang} className="hero-first on-yellow" preload>{words}</BigPoster>
          : <Link href={seasonPage} className="poster hero-first on-yellow" aria-label={dict.home.shopSeason}><span className="poster-sheet">{words}</span></Link>}
        {second && <BigPoster piece={second} lang={lang} className="hero-second on-burgundy" preload />}
        <div className="poster hero-season on-black">
          <div className="poster-sheet">
            <h2>{pick(says.title, lang) || (season ? pick(season.name, lang) : dict.shop.allProducts)}</h2>
            <p>{pick(says.text, lang) || (winter ? dict.home.winterText : dict.home.seasonText)}</p>
            <Link href={says.link ? `/${lang}/${says.link}` : seasonPage} className="btn btn-primary">{pick(says.button, lang) || dict.home.shopSeason}</Link>
          </div>
        </div>
      </section>

      <section className="container wall-section">
        <h2 className="wall-title">{dict.home.wall}</h2>
        <ProductGrid className="wall" products={ordered.slice(0, 8)} catalog={catalog} lang={lang} />
        <Link href={seasonPage} className="btn btn-dark view-all">{dict.home.viewAll}</Link>
      </section>

      {banners.some((b) => b.image) && (
        <section className="container banners">
          {banners.filter((b) => b.image).map((b) => (
            <Link key={b.image} href={`/${lang}/${b.link || 'shop'}`} className="poster banner on-paper">
              <span className="poster-sheet"><img src={b.image} alt={pick(b.title, lang) || dict.home.shopAll} loading="lazy" /></span>
            </Link>
          ))}
        </section>
      )}

      {repeated && (
        <div className="repeated">
          {Array.from({ length: 9 }, (_, i) => (
            <Link key={i} href={`/${lang}/products/${repeated.product.slug}`} prefetch={false} className="poster on-yellow"
              {...(i ? { 'aria-hidden': true, tabIndex: -1 } : { 'aria-label': pick(repeated.product.name, lang) })}>
              <span className="poster-sheet">
                <Image src={repeated.cut.src} width={repeated.cut.width} height={repeated.cut.height} alt="" sizes="300px" />
                <span className="repeated-words" aria-hidden="true">{dict.home.justArena}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
