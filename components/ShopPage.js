import { collectionOrder } from '@/lib/store-copy.js'
import Link from 'next/link'
import ShopControls from './ShopControls.js'
import { ProductGrid } from './ProductCard.js'
import { getDictionary, pick, fill } from '../lib/i18n.js'
import { parseFilters, filterProducts, sortProducts, facetsOf } from '../lib/catalog.js'
import { getCatalog } from '../lib/source.js'

// The shop: every product, or one collection, with search, sort and filters.
export default function ShopPage({ lang, searchParams, collection = null }) {
  const dict = getDictionary(lang)
  const catalog = getCatalog()
  const filters = parseFilters(searchParams)
  if (collection) filters.collection = collection.slug
  const products = sortProducts(collectionOrder(filterProducts(catalog, filters), filters.collection), filters.sort)
  const basePath = collection ? `/${lang}/collections/${collection.slug}` : `/${lang}/shop`
  const title = collection ? pick(collection.name, lang) : dict.shop.allProducts
  const count = products.length
  const scoped = collection ? catalog.products.filter((p) => (p.collections || [p.collection]).includes(collection.slug)) : catalog.products

  return (
    <div className="container shop">
      <h1 className="visually-hidden">{filters.q ? fill(dict.shop.resultsFor, { q: filters.q }) : title}</h1>
      <p className="shop-slogan" lang="en" dir="ltr">NO LIMITS JUST ARENA</p>
      <div className="shop-layout">
        <ShopControls
          basePath={basePath}
          filters={filters}
          facets={facetsOf({ ...catalog, products: scoped })}
          palette={catalog.colors}
          lang={lang}
          dict={{ ...dict.shop, oneSize: dict.product.oneSize }}
          count={count}
          fixedCollection={Boolean(collection)}
        />
        <div className="shop-results">
          {count ? (
            <ProductGrid showRatings products={products} catalog={catalog} lang={lang} />
          ) : (
            <div className="empty-state">
              <p>{dict.shop.noResults}</p>
              <p className="hint">{dict.shop.noResultsHint}</p>
              <Link href={basePath} className="btn btn-outline">{dict.shop.clear}</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
