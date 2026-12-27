import Image from 'next/image'
import {campaign} from '../lib/style.js'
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
  const products = sortProducts(filterProducts(catalog, filters), filters.sort)
  const basePath = collection ? `/${lang}/collections/${collection.slug}` : `/${lang}/shop`
  const title = collection ? pick(collection.name, lang) : dict.shop.allProducts
  const count = products.length
  const edit=collection && campaign(catalog,collection)

  return (
    <div className="container shop">
      <nav className="breadcrumbs" aria-label={dict.nav.breadcrumb}>
        <Link href={`/${lang}`}>{dict.nav.home}</Link>
        {collection ? <><span aria-hidden="true">/</span><Link href={`/${lang}/shop`}>{dict.shop.title}</Link></> : null}
        <span aria-hidden="true">/</span>
        <span aria-current="page">{title}</span>
      </nav>
      <div className={edit?.src && !filters.q?'shop-head collection-cover':'shop-head'} style={{'--tone':edit?.tone}}>
        {edit?.src && !filters.q && <Image src={edit.src} fill sizes="(max-width:700px) 60vw, 430px" priority alt=""/>}
        <h1 className="page-title">{filters.q ? fill(dict.shop.resultsFor, { q: filters.q }) : title}</h1>
        <p className="shop-count" aria-live="polite">{count === 1 ? dict.shop.countOne : fill(dict.shop.count, { n: count })}</p>
      </div>
      <div className="shop-layout">
        <ShopControls
          basePath={basePath}
          filters={filters}
          facets={facetsOf(catalog)}
          palette={catalog.colors}
          lang={lang}
          dict={{ ...dict.shop, oneSize: dict.product.oneSize }}
          count={count}
          fixedCollection={Boolean(collection)}
        />
        <div className="shop-results">
          {count ? (
            <ProductGrid products={products} catalog={catalog} lang={lang} />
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
