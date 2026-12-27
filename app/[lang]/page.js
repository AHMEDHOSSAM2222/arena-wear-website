import { collectionOrder } from '@/lib/store-copy.js'
import Link from 'next/link'
import Intro from '@/components/Intro.js'
import { ProductGrid } from '@/components/ProductCard.js'
import { pick, getDictionary } from '@/lib/i18n.js'
import { parseFilters, filterProducts, sortProducts } from '@/lib/catalog.js'
import { getCatalog, getSite } from '@/lib/source.js'
import { nearestPage } from '@/lib/shopify.js'
import { pageMeta } from '@/lib/seo.js'

// The home page, as on arenaweareg.com: the intro video, the season's
// photo, a moving strip of the pieces, the slogan, and the season's grid.

// The strip's pictures (public/home/strip-<n>.webp) and what each one is.
const STRIP = [
  'balloon-fit-sweatpants', 'cardijen-blazer', 'cardijen-blazer', 'cardijen-polo', 'cardijen-polo',
  'woman-wide-leg-sweat-pants', 'woman-wide-leg-sweat-pants', 'burgundy-round-hoodie', 'off-white-round-hoodie',
  'round-hoodie', 'burgundy-quarter-zipper-sweatshirt', 'half-zipper-hoodie', 'off-white-quarter-zipper',
]
const SETS = 4 // printed again and again, so the loop never shows a gap

export async function generateMetadata({ params }) {
  const { lang } = await params
  return pageMeta(lang, '', { title: { absolute: 'Arena Wear' }, description: getDictionary(lang).meta.description })
}

export default async function Home({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const catalog = getCatalog()
  const site = getSite()

  const season = catalog.collections.find((c) => c.slug === 'winter-26')
    || catalog.collections.find((c) => /winter/i.test(`${c.slug} ${c.name.en}`)) || catalog.collections[0]
  const seasonPage = season ? `/${lang}/collections/${season.slug}` : `/${lang}/shop`
  const pieces = filterProducts(catalog, { ...parseFilters({}), collection: season?.slug || null })
  const shown = sortProducts(collectionOrder(pieces, season?.slug), 'featured').slice(0, 8)

  // The photo at the top: the first banner from Arena (Website → Banners),
  // or the winter one. Its words are part of the picture.
  const banner = site.banners?.[0]
  const hero = banner?.image
    ? { src: banner.image, href: `/${lang}/${banner.link || 'shop'}`, label: pick(banner.title, lang) || dict.home.shopAll }
    : { src: '/home/winter-27.jpg', href: seasonPage, label: season ? pick(season.name, lang) : dict.home.shopAll }

  return (
    <>
      <Intro label={dict.home.enter} />
      <h1 className="visually-hidden">Arena Wear</h1>
      <Link href={hero.href} className="season-hero" aria-label={hero.label}>
        <img src={hero.src} alt="" width="2400" height="1350" fetchPriority="high" />
      </Link>

      <div className="photo-strip" dir="ltr">
        <div className="photo-strip-track">
          {Array.from({ length: SETS }, (_, set) => STRIP.map((slug, i) => {
            const product = catalog.products.find((p) => p.slug === slug)
            return (
              <Link key={`${set}-${i}`} href={product ? `/${lang}/products/${slug}` : nearestPage(catalog, slug, lang)} prefetch={false}
                {...(set ? { 'aria-hidden': true, tabIndex: -1 } : { 'aria-label': product ? pick(product.name, lang) : dict.home.shopAll })}>
                <img src={`/home/strip-${i + 1}.webp`} alt="" width="400" height="500" loading="lazy" />
              </Link>
            )
          }))}
        </div>
      </div>

      <p className="slogan" lang="en" dir="ltr">NO LIMITS, JUST ARENA, YOUR STYLE, DEFINED IN OUR ARENA</p>

      <section className="season-grid container">
        <h2>{season ? pick(season.name, lang) : dict.shop.allProducts}</h2>
        <Link href={seasonPage} className="view-all">{dict.home.viewAll}</Link>
        <ProductGrid products={shown} catalog={catalog} lang={lang} />
      </section>
    </>
  )
}
