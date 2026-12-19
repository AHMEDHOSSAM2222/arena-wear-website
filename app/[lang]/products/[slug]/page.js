import Link from 'next/link'
import { redirect } from 'next/navigation'
import ProductView from '@/components/ProductView.js'
import { ProductGrid } from '@/components/ProductCard.js'
import { getDictionary, pick, fill, LOCALES } from '@/lib/i18n.js'
import { productBySlug, collectionBySlug, relatedProducts, defaultColor, isInStock, sizeChartOf, photosFor } from '@/lib/catalog.js'
import { getCatalog, getSite } from '@/lib/source.js'
import { nearestPage } from '@/lib/shopify.js'
import { siteUrl } from '@/lib/site.js'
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
  const collection = collectionBySlug(catalog, product.collection)
  const name = pick(product.name, lang)
  const palette = Object.fromEntries(product.colors.map((c) => [c, catalog.colors[c]]))
  const sizeChart = sizeChartOf(catalog, product)
  const photos = product.colors.flatMap((c) => photosFor(product, c))
  const details = pick(product.details, lang) || []
  const perks = site.preview ? [pick(site.announcement, lang)] : [
    fill(dict.product.deliveryLines[0], { days: pick(site.delivery, lang) }),
    dict.product.deliveryLines[1],
    fill(dict.product.deliveryLines[2], { n: site.exchangeDays }),
  ]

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
    <div className="container product-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav className="breadcrumbs" aria-label={dict.nav.breadcrumb}>
        <Link href={`/${lang}`}>{dict.nav.home}</Link>
        <span aria-hidden="true">/</span>
        {collection && <><Link href={`/${lang}/collections/${collection.slug}`}>{pick(collection.name, lang)}</Link><span aria-hidden="true">/</span></>}
        <span aria-current="page">{name}</span>
      </nav>

      <ProductView
        product={product}
        palette={palette}
        sizeChart={sizeChart}
        lang={lang}
        dict={{ product: dict.product, sizeChart: dict.sizeChart }}
        initialColor={defaultColor(product)}
        perks={perks}
      />

      <div className="product-more">
        <details open>
          <summary>{dict.product.details}</summary>
          <p>{pick(product.description, lang)}</p>
          {details.length > 0 && <ul className="dot-list">{details.map((d) => <li key={d}>{d}</li>)}</ul>}
        </details>
        <details>
          <summary>{dict.product.delivery}</summary>
          <ul className="dot-list">{perks.map((p) => <li key={p}>{p}</li>)}</ul>
          <p><Link href={`/${lang}/policies`} className="text-link">{dict.policies.title}</Link></p>
        </details>
      </div>

      <section className="section">
        <div className="section-head"><h2 className="section-title">{dict.product.related}</h2></div>
        <ProductGrid products={relatedProducts(catalog, product, 4)} catalog={catalog} lang={lang} />
      </section>
    </div>
  )
}
