import { ReviewCount } from './Reviews.js'
import PieceCard from './PieceCard.js'
import { pick, fill, getDictionary } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { colorOf, defaultColor, isInStock, isOnSale, priceRange, sortSizes, variantOf, variantPrice } from '../lib/catalog.js'
import { picturesOf } from '../lib/pictures.js'
import { cardPhoto, placeOf } from '../lib/lineup.js'
import { bottoms } from '../lib/style.js'

export function Price({ product, lang, className = '' }) {
  const { min, max } = priceRange(product)
  const from = max > min ? getDictionary(lang).product.from : null
  return (
    <span className={`price ${className}`}>
      <span className="price-now">{from ? fill(from, { price: formatPrice(min, lang) }) : formatPrice(product.price, lang)}</span>
      {isOnSale(product) && <s className="price-was">{formatPrice(product.compareAtPrice, lang)}</s>}
    </span>
  )
}

// What a card needs of each of the piece's colours: its photo, another for
// when the mouse is on it, and the sizes with their stock.
async function looksOf(product, catalog, lang) {
  const dict = getDictionary(lang).product
  return Promise.all(product.colors.map(async (id) => {
    const pictures = await picturesOf(product, id)
    const front = cardPhoto(pictures, bottoms(product))
    const alike = (p) => p !== front && Boolean(p.cut) === Boolean(front.cut) && placeOf(p.cut) !== 'close'
    const color = colorOf(catalog, id)
    return {
      id, name: pick(color.name, lang), hex: color.hex, front, back: pictures.find(alike) || null,
      art: { kind: product.kind, color: color.hex, print: product.print, wide: product.wide },
      sizes: sortSizes(product.sizes).map((size) => {
        const v = variantOf(product, id, size)
        const one = /^one size$/i.test(size)
        return {
          size, label: one ? dict.oneSize : size, add: one ? dict.addToCart : fill(dict.addSize, { size }),
          sku: v?.sku, stock: v?.stock || 0, price: variantPrice(product, v),
        }
      }),
    }
  }))
}

export async function productCards(products, { catalog, lang, showRatings = false }) {
  const dict = getDictionary(lang).product
  const words = { soldOut: dict.soldOut, color: dict.color, size: dict.size }
  const looks = await Promise.all(products.map((p) => looksOf(p, catalog, lang)))
  return products.map((p, i) => (
    <PieceCard key={p.slug} lang={lang} slug={p.slug} name={pick(p.name, lang)} looks={looks[i]} first={defaultColor(p)}
      available={isInStock(p)} dict={words} price={<Price product={p} lang={lang} />}>
      {showRatings && <ReviewCount slug={p.slug} lang={lang} />}
    </PieceCard>
  ))
}

export async function ProductGrid({ products, className = 'product-grid', ...rest }) {
  return <div className={className}>{await productCards(products, rest)}</div>
}
