import { ReviewCount } from './Reviews.js'
import QuickAdd from './QuickAdd.js'
import Link from 'next/link'
import Image from 'next/image'
import GarmentArt from './GarmentArt.js'
import { pick, fill, getDictionary } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { colorOf, defaultColor, isInStock, isOnSale, photosFor, priceRange } from '../lib/catalog.js'

// The sizes a product card's photo is shown at, so phones get small files.
export const CARD_SIZES = '(min-width: 1100px) 33vw, (min-width: 768px) 33vw, 50vw'

// A product's picture: the colour's photo when it has one, else the
// drawing in that colour (the back of it for index 1).
export function ProductPicture({ product, catalog, color, view = 'front', index = 0, label, sizes = CARD_SIZES }) {
  const shown = color || defaultColor(product)
  const photo = photosFor(product, shown)[index]
  if (photo) return <Image src={photo} alt={label} fill sizes={sizes} className="product-photo" />
  if (index > 0 && photosFor(product, shown).length) return null
  return (
    <GarmentArt
      kind={product.kind}
      color={colorOf(catalog, shown).hex}
      print={product.print}
      view={view}
      wide={product.wide}
      label={label}
    />
  )
}

export function Price({ product, lang, className = '' }) {
  const { min, max } = priceRange(product)
  const from = max > min ? getDictionary(lang).product.from : null
  return (
    <span className={`price ${className}`}>
      <span className={isOnSale(product) ? 'price-now on-sale' : 'price-now'}>{from ? fill(from, { price: formatPrice(min, lang) }) : formatPrice(product.price, lang)}</span>
      {isOnSale(product) && <s className="price-was">{formatPrice(product.compareAtPrice, lang)}</s>}
    </span>
  )
}

export default function ProductCard({ product, catalog, lang, showRatings }) {
  const dict = getDictionary(lang)
  const name = pick(product.name, lang)
  const available = isInStock(product)
  const color = defaultColor(product)
  const photos = photosFor(product, color)
  const front = product.preview && photos.length > 1 && [
    'half-zipper-hoodie', 'burgundy-quarter-zipper-sweatshirt', 'burgundy-round-hoodie', 'off-white-quarter-zipper',
  ].includes(product.slug) ? 1 : 0
  return (
    <article className={`product-card${available ? '' : ' sold-out'}`}>
      <Link href={`/${lang}/products/${product.slug}`} className="product-card-link">
        <div className="product-tile">
          <div className={`tile-view tile-front${photos.length ? ' has-photo' : ''}`}><ProductPicture product={product} catalog={catalog} color={color} index={front} label={name} /></div>
          {(photos.length !== 1) && (
            <div className={`tile-view tile-back${photos.length > 1 ? ' has-photo' : ''}`} aria-hidden="true"><ProductPicture product={product} catalog={catalog} color={color} view="back" index={1 - front} label="" /></div>
          )}
          {(!available || isOnSale(product)) && <span className="badge">{available ? dict.product.sale : dict.product.soldOut}</span>}
        </div>
        <div className="product-card-body">
          <h3 className="product-card-name" dir="auto">{name}</h3>
          <Price product={product} lang={lang} />
          {showRatings && <ReviewCount slug={product.slug} lang={lang} />}
        </div>
      </Link>
      {available && <QuickAdd lang={lang} name={name} slug={product.slug}
        options={product.colors.map(id => ({
          id, name: colorOf(catalog, id).name, photo: photosFor(product, id)[0],
          sizes: product.variants.filter(v => v.color === id && v.stock > 0).map(v => ({
            sku: v.sku, stock: v.stock, size: v.size, price: v.price ?? product.price,
          })),
        }))} />}
    </article>
  )
}

export function ProductGrid({ products, catalog, lang, showRatings = false }) {
  return (
    <div className="product-grid">
      {products.map((p) => <ProductCard key={p.slug} showRatings={showRatings} product={p} catalog={catalog} lang={lang} />)}
    </div>
  )
}
