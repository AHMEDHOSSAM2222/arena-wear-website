import Link from 'next/link'
import Image from 'next/image'
import Intro from '@/components/Intro.js'
import LineUp from '@/components/LineUp.js'
import Pieces from '@/components/Pieces.js'
import { productCards } from '@/components/ProductCard.js'
import { pick, fill, getDictionary } from '@/lib/i18n.js'
import { formatPrice } from '@/lib/format.js'
import { collectionPicture, colorOf, isInStock, priceRange, sortProducts } from '@/lib/catalog.js'
import { lineUp, wornWith } from '@/lib/lineup.js'
import { picturesOf } from '@/lib/pictures.js'
import { bottoms } from '@/lib/style.js'
import { getCatalog, getSite } from '@/lib/source.js'
import { collectionOrder } from '@/lib/store-copy.js'
import { pageMeta } from '@/lib/seo.js'

// The home page: everyone in a row on one studio floor, the pieces they
// wear, every piece with its sizes, the banners from Arena, the collections.

const MOST = 8 // pieces under each tab

// The collections shown with a photo, the first three of these there are.
const DOORS = ['hoodies-zip-ups', 'polo-cardigan', 'sweatpants', 't-shirts-polos', 'tops', 'hoodies']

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
  const inSeason = (p) => (p.collections ?? [p.collection]).includes(season?.slug)
  const pieces = sortProducts([...collectionOrder(catalog.products.filter(inSeason), season?.slug), ...catalog.products.filter((p) => !inSeason(p))], 'featured')

  const piece = (product, color) => {
    const { min, max } = priceRange(product)
    const price = formatPrice(min, lang)
    return {
      href: `/${lang}/products/${product.slug}`, name: pick(product.name, lang), color: pick(colorOf(catalog, color).name, lang),
      price: max > min ? fill(dict.product.from, { price }) : price,
    }
  }
  const row = await lineUp(catalog, pieces.filter(inSeason), picturesOf)
  const people = row.map(({ product, color, cut }) => {
    const other = wornWith(catalog, product, color)
    const worn = [piece(product, color), ...(other ? [piece(other.product, other.color)] : [])]
    return { cut, worn, label: worn.map((w) => `${w.name}, ${w.color}`).join(' + ') }
  })

  // The first pieces of every tab, whichever is open.
  const part = (p) => (bottoms(p) ? 'bottoms' : 'tops')
  const listed = pieces.filter((p, i) => i < MOST || pieces.filter((o) => part(o) === part(p)).indexOf(p) < MOST)
  const cards = (await productCards(listed, { catalog, lang })).map((card, i) => ({ key: card.key, part: part(listed[i]), card }))
  const tabs = [[null, dict.home.everything], ...['tops', 'bottoms'].filter((k) => cards.some((c) => c.part === k)).map((k) => [k, dict.home[k]])]

  const banners = (site.banners || []).filter((b) => b.image || pick(b.title, lang))
  const doors = DOORS.map((slug) => catalog.collections.find((c) => c.slug === slug)).filter(Boolean)
    .map((c) => ({ ...c, photo: doorPhoto(catalog, c) })).filter((c) => c.photo).slice(0, 3)

  return (
    <>
      <Intro label={dict.home.enter} />
      {people.length ? <LineUp title={dict.home.pick} label={dict.home.people} people={people} /> : (
        <section className="line line-empty">
          <h1>{season ? pick(season.name, lang) : 'Arena Wear'}</h1>
          <p>{pick(site.tagline, lang)}</p>
          <Link href={season ? `/${lang}/collections/${season.slug}` : `/${lang}/shop`} className="btn btn-primary">{dict.home.shopSeason}</Link>
        </section>
      )}

      <Pieces title={dict.home.pieces} tabs={tabs} cards={cards} most={MOST}>
        <Link href={`/${lang}/shop`} className="btn btn-outline view-all">{dict.home.viewAll}</Link>
      </Pieces>

      {banners.map((b) => (
        <section key={b.image || pick(b.title, 'en')} className="banner">
          {b.image && <img src={b.image} alt="" loading="lazy" />}
          <div className="banner-text">
            <div>
              {pick(b.title, lang) && <h2>{pick(b.title, lang)}</h2>}
              {pick(b.text, lang) && <p>{pick(b.text, lang)}</p>}
            </div>
            <Link href={`/${lang}/${b.link || 'shop'}`} className="btn btn-primary">{pick(b.button, lang) || dict.home.shopSeason}</Link>
          </div>
        </section>
      ))}

      {doors.length === 3 && (
        <section className="doors" aria-label={dict.nav.collections}>
          {doors.map((c) => (
            <Link key={c.slug} href={`/${lang}/collections/${c.slug}`}>
              <Image src={c.photo} alt="" fill sizes="(min-width: 750px) 34vw, 100vw" />
              <span>{pick(c.name, lang)}</span>
            </Link>
          ))}
        </section>
      )}
    </>
  )
}

// A collection's own photo, else one of its pieces'.
const doorPhoto = (catalog, collection) => collectionPicture(catalog, collection)?.photo || null
