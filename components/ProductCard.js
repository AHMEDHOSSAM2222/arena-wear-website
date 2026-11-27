import Link from 'next/link'
import GarmentArt from './GarmentArt.js'
import { pick, fill, getDictionary } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { colorOf, defaultColor, isInStock, isOnSale, discountPercent } from '../lib/catalog.js'

// A product's picture: its photo when it has one (phase 2), else the
// drawing in that colour.
export function ProductPicture({ product, catalog, color, view = 'front', index = 0, label }) {
  const photo = product.images?.[index]
  if (photo) return <img src={photo} alt={label} className="product-photo" loading="lazy" />
  return (
    <GarmentArt
      kind={product.kind}
      color={colorOf(catalog, color || defaultColor(product)).hex}
      print={product.print}
      view={view}
      wide={product.wide}
      label={label}
    />
  )
}

export function Price({ product, lang, className = '' }) {
  return (
    <span className={`price ${className}`}>
      <span className={isOnSale(product) ? 'price-now on-sale' : 'price-now'}>{formatPrice(product.price, lang)}</span>
      {isOnSale(product) && <s className="price-was">{formatPrice(product.compareAtPrice, lang)}</s>}
    </span>
  )
}

export default function ProductCard({ product, catalog, lang }) {
  const dict = getDictionary(lang)
  const name = pick(product.name, lang)
  const available = isInStock(product)
  const color = defaultColor(product)
  return (
    <article className={`product-card${available ? '' : ' sold-out'}`}>
      <Link href={`/${lang}/products/${product.slug}`} className="product-card-link">
        <div className="product-tile">
          <div className="tile-view tile-front"><ProductPicture product={product} catalog={catalog} color={color} label={name} /></div>
          <div className="tile-view tile-back" aria-hidden="true"><ProductPicture product={product} catalog={catalog} color={color} view="back" index={1} label="" /></div>
          <div className="badges">
            {!available && <span className="badge badge-muted">{dict.product.soldOut}</span>}
            {available && isOnSale(product) && <span className="badge badge-gold" dir="ltr">−{discountPercent(product)}%</span>}
            {available && product.isNew && <span className="badge">{dict.product.new}</span>}
          </div>
        </div>
        <div className="product-card-body">
          <h3 className="product-card-name">{name}</h3>
          <Price product={product} lang={lang} />
          <div className="swatch-row">
            {product.colors.map((c) => (
              <span key={c} className="swatch-dot" style={{ background: colorOf(catalog, c).hex }} aria-hidden="true" />
            ))}
            <span className="visually-hidden">{fill(dict.product.colorCount, { n: product.colors.length })}</span>
          </div>
        </div>
      </Link>
    </article>
  )
}

export function ProductGrid({ products, catalog, lang }) {
  return (
    <div className="product-grid">
      {products.map((p) => <ProductCard key={p.slug} product={p} catalog={catalog} lang={lang} />)}
    </div>
  )
}
