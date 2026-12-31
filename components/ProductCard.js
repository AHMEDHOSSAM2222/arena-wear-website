import { ReviewCount } from './Reviews.js'
import QuickAdd from './QuickAdd.js'
import Link from 'next/link'
import Image from 'next/image'
import GarmentArt from './GarmentArt.js'
import { pick, fill, getDictionary } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { colorOf, defaultColor, isInStock, isOnSale, photosFor, priceRange } from '../lib/catalog.js'
import { picturesOf } from '../lib/pictures.js'
import { papers, posterPhoto, posterWords, wordSize } from '../lib/poster.js'
import { bottoms } from '../lib/style.js'

// The sizes a poster's photo is shown at, so phones get small files.
const CARD_SIZES = '(min-width: 1100px) 33vw, (min-width: 750px) 40vw, 50vw'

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

// The big word on a poster, behind the model.
export function PosterWord({ words, lang }) {
  return (
    <span className="poster-word" aria-hidden="true" lang={lang} style={{ '--word': wordSize(words) }}>
      {words.map((word) => <span key={word}>{word}</span>)}
    </span>
  )
}

// What a poster needs of a piece: its photo for the front, another for when
// the mouse is on it, and what decides the colour of its paper.
export async function posterOf(product, catalog, colorKey) {
  const color = colorKey || defaultColor(product)
  const pictures = await picturesOf(product, color)
  const front = posterPhoto(pictures, bottoms(product))
  const back = posterPhoto(pictures.filter((p) => p !== front && Boolean(p.cut) === Boolean(front?.cut)), bottoms(product))
  return {
    color, front, back,
    hex: colorOf(catalog, color).hex,
    glow: Boolean(front?.cut?.glow),
    framed: Boolean(front && !front.cut),
  }
}

function PosterPicture({ picture, label, className = '' }) {
  if (picture.cut) return <Image src={picture.cut.src} width={picture.cut.width} height={picture.cut.height} alt={label} sizes={CARD_SIZES} className={`poster-model${picture.cut.top ? ' from-top' : ''} ${className}`} />
  return <Image src={picture.src} alt={label} fill sizes={CARD_SIZES} className={className} />
}

function ProductCard({ product, catalog, lang, showRatings, poster, paper }) {
  const dict = getDictionary(lang)
  const name = pick(product.name, lang)
  const available = isInStock(product)
  const { front, back, color, framed } = poster
  const words = posterWords(product.name, lang, product.colors.map((id) => colorOf(catalog, id).name))
  return (
    <article className={`poster product-card on-${paper}${framed ? ' framed' : ''}${available ? '' : ' sold-out'}`}>
      <Link href={`/${lang}/products/${product.slug}`} className="poster-sheet">
        <span className="poster-art">
          <PosterWord words={words} lang={lang} />
          <span className="poster-picture">
            {front ? <PosterPicture picture={front} label={name} />
              : <GarmentArt kind={product.kind} color={colorOf(catalog, color).hex} print={product.print} wide={product.wide} label={name} />}
            {back && <PosterPicture picture={back} label="" className="poster-alt" />}
          </span>
          {!available && <span className="sticker">{dict.product.soldOut}</span>}
        </span>
        <span className="poster-strip">
          <h3 dir="auto">{name}</h3>
          <Price product={product} lang={lang} />
          {showRatings && <ReviewCount slug={product.slug} lang={lang} />}
        </span>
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

// The pieces as posters, no two neighbours on the same paper.
export async function productCards(products, { catalog, lang, showRatings = false }) {
  const posters = await Promise.all(products.map((p) => posterOf(p, catalog)))
  const grounds = papers(posters)
  return products.map((p, i) => (
    <ProductCard key={p.slug} product={p} catalog={catalog} lang={lang} showRatings={showRatings} poster={posters[i]} paper={grounds[i]} />
  ))
}

export async function ProductGrid({ products, className = 'product-grid', ...rest }) {
  return <div className={className}>{await productCards(products, rest)}</div>
}
