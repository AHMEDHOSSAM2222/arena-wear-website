import Reviews from '@/components/Reviews.js'
import {delivery,returns} from '@/lib/delivery.js'
import { redirect } from 'next/navigation'
import ProductView from '@/components/ProductView.js'
import { ProductGrid, Price } from '@/components/ProductCard.js'
import { getDictionary, pick, LOCALES } from '@/lib/i18n.js'
import { productBySlug, relatedProducts, defaultColor, isInStock, sizeChartOf, photosFor } from '@/lib/catalog.js'
import { getCatalog, getSite, isLive } from '@/lib/source.js'
import { nearestPage } from '@/lib/shopify.js'
import { picturesOf } from '@/lib/pictures.js'
import { cardPhoto, pagePhotos, wornWith } from '@/lib/lineup.js'
import { bottoms } from '@/lib/style.js'
import { siteUrl } from '@/lib/site.js'
import { offersFor } from '@/lib/offers.js'
import { pageMeta } from '@/lib/seo.js'

// A product Arena publishes after the website was built has its page made
// on its first visit; an address that isn't one goes elsewhere (below).
export const dynamicParams = true

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => getCatalog().products.map((p) => ({ lang, slug: p.slug })))
}

export async function generateMetadata({ params }) {
  const { lang, slug } = await params
  const product = productBySlug(getCatalog(), slug)
  if (!product) return {}
  return pageMeta(lang, `products/${slug}`, {
    title: pick(product.name, lang),
    description: pick(product.description, lang),
    image: product.colors.map((c) => photosFor(product, c)[0]).find(Boolean),
  })
}

export default async function ProductPage({ params }) {
  const { lang, slug } = await params
  const catalog = getCatalog()
  const product = productBySlug(catalog, slug)
  // An address that isn't a product here (an old Shopify one, or a product
  // taken off the website): the closest product, else the shop.
  if (!product) redirect(nearestPage(catalog, slug, lang))
  const dict = getDictionary(lang)
  const site = getSite()
  const name = pick(product.name, lang)
  const palette = Object.fromEntries(product.colors.map((c) => [c, catalog.colors[c]]))
  const sizeChart = sizeChartOf(catalog, product)
  const photos = product.colors.flatMap((c) => photosFor(product, c))
  const others = relatedProducts(catalog, product, 4)
  // The winter sweatshirts have a page of their own for each colour, as on
  // Shopify: each page's swatches lead to the others.
  const group = [
    ['half-zipper-hoodie', 'burgundy-quarter-zipper-sweatshirt', 'off-white-quarter-zipper'],
    ['round-hoodie', 'burgundy-round-hoodie', 'off-white-round-hoodie'],
  ].find((slugs) => slugs.includes(slug))
  const siblings = group ? group.map((id) => productBySlug(catalog, id))
    .filter(Boolean).map((p) => ({ slug: p.slug, ...catalog.colors[defaultColor(p)] })) : []

  // Each colour's photos, the whole outfit first, and what it is worn with.
  const looks = Object.fromEntries(await Promise.all(product.colors.map(async (c) => {
    const other = wornWith(catalog, product, c)
    return [c, {
      photos: pagePhotos(await picturesOf(product, c), bottoms(product)),
      worn: other && {
        href: `/${lang}/products/${other.product.slug}`,
        name: pick(other.product.name, lang),
        picture: cardPhoto(await picturesOf(other.product, other.color), bottoms(other.product)),
        price: <Price product={other.product} lang={lang} />,
      },
    }]
  })))

  // What Google reads about the product: name, price, in stock or not.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description: pick(product.description, lang),
    sku: product.variants[0]?.sku,
    brand: { '@type': 'Brand', name: 'Arena Wear' },
    ...(photos.length ? { image: photos.map((u) => `${siteUrl()}${u}`) } : {}),
    offers: {
      '@type': 'Offer',
      url: `${siteUrl()}/${lang}/products/${product.slug}`,
      priceCurrency: 'EGP',
      price: product.price,
      availability: isInStock(product) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  }

  return (
    <div className="product-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ProductView
        key={product.slug}
        product={product}
        looks={looks}
        palette={palette}
        siblings={siblings}
        sizeChart={sizeChart}
        lang={lang}
        dict={{ product: dict.product, sizeChart: dict.sizeChart, sizeFinder: dict.sizeFinder, policies: dict.policies }}
        initialColor={defaultColor(product)}
        offers={offersFor(site.offers, product.slug).map((o) => pick(o.name, lang))}
        shipping={delivery(site, lang)}
        policy={returns(site, lang)}
      />

      <Reviews catalog={catalog} lang={lang} slug={product.slug} canWrite={isLive() && !site.preview} />
      {others.length > 0 && <section className="pieces">
        <div className="pieces-top"><h2>{dict.product.related}</h2></div>
        <ProductGrid products={others} catalog={catalog} lang={lang} />
      </section>}
    </div>
  )
}
