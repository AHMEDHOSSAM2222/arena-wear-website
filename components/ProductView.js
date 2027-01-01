'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Save } from './Saved.js'
import SizeFinder from './SizeFinder.js'
import { SIZES } from '../lib/size-finder.js'
import { MAX_PER_LINE } from '../lib/cart.js'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Figure from './Figure.js'
import GarmentArt from './GarmentArt.js'
import { useCart } from './CartProvider.js'
import { ChevronIcon } from './Icons.js'
import { pick, fill } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { LOW_STOCK, sortSizes, variantOf, stockOf, photosFor, variantPrice, priceRange } from '../lib/catalog.js'
import { track, contentsOf, CURRENCY } from '../lib/pixel.js'

// The top of a product page: photos on one side; colour, size, quantity
// and Add to cart on the other. Everything here follows the colour picked.

const VIEWS = ['front', 'back', 'detail']

// The chosen colour's photos on the studio floor, or the drawings when it has
// none: one at a time on a phone, two side by side on a computer.
function Gallery({ product, photos, colorHex, name, lang, dict }) {
  const strip = useRef(null)
  const thumbs = useRef(null)
  const [active, setActive] = useState(0)
  const [seen, setSeen] = useState(1) // how many fit side by side
  const slides = photos.length ? photos : VIEWS.map((view) => ({ view }))
  const step = () => strip.current.children[0].offsetWidth
  function show(i) {
    const last = slides.length - Math.round(strip.current.clientWidth / step())
    const index = i < 0 ? last : i > last && i === active + 1 ? 0 : Math.min(i, last)
    strip.current.scrollTo({ left: index * step() * (lang === 'ar' ? -1 : 1) })
  }
  function onScroll() {
    const i = Math.round(Math.abs(strip.current.scrollLeft) / step())
    if (i === active) return
    setActive(i)
    const row = thumbs.current
    const thumb = row?.children[i]
    if (thumb) row.scrollTo({ left: thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2 })
  }
  useEffect(() => {
    const fit = () => setSeen(Math.round(strip.current.clientWidth / step()))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  const art = (view) => ({ kind: product.kind, color: colorHex, print: product.print, view, wide: product.wide })

  return (
    <div className="gallery">
      <div className="stage">
        <div className="gallery-strip" ref={strip} onScroll={onScroll} tabIndex={0} aria-label={name}>
          {slides.map((s, i) => (
            <div className="gallery-slide" key={i}>
              <Figure picture={s.view ? null : s} art={art(s.view)} sizes="(min-width: 900px) 40vw, 100vw" preload={i === 0}
                label={s.view ? fill(dict.imageOf, { name, view: dict.views[s.view] }) : fill(dict.photoCount, { i: i + 1, n: slides.length })} />
            </div>
          ))}
        </div>
        {slides.length > seen && <>
          <button type="button" className="turn prev" onClick={() => show(active - 1)} aria-label={dict.previousPhoto}><ChevronIcon /></button>
          <button type="button" className="turn next" onClick={() => show(active + 1)} aria-label={dict.nextPhoto}><ChevronIcon /></button>
        </>}
      </div>
      {slides.length > 1 && <div className="gallery-thumbs" ref={thumbs}>
        {slides.map((s, i) => (
          <button
            type="button"
            key={i}
            className={`gallery-thumb${i >= active && i < active + seen ? ' active' : ''}`}
            aria-label={fill(dict.photoCount, { i: i + 1, n: slides.length })}
            aria-current={i === active}
            onClick={() => show(i)}
          >
            {s.src ? <Image src={s.src} alt="" fill sizes="64px" /> : <GarmentArt {...art(s.view)} label="" />}
          </button>
        ))}
      </div>}
    </div>
  )
}

function SizeChart({ chart, sizes, dict, lang }) {
  return (
    <div className="chart">
      {chart.image ? <img src={chart.image} alt={dict.title} /> : <>
        <div className="table-scroll">
          <table className="size-table">
            <thead>
              <tr><th scope="col">{dict.size}</th>{chart.columns.map((c, i) => <th scope="col" key={i}>{typeof c === 'string' ? (dict[c] ?? c) : pick(c, lang)}</th>)}</tr>
            </thead>
            <tbody>
              {sizes.filter((s) => chart.rows[s]).map((s) => (
                <tr key={s}><th scope="row">{s}</th>{chart.rows[s].map((v, i) => <td key={i}>{v}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">{dict.note}</p>
      </>}
    </div>
  )
}

function Detail({ title, open, children }) {
  return (
    <details open={open}>
      <summary>{title}<ChevronIcon width={14} height={14} /></summary>
      <div>{children}</div>
    </details>
  )
}

export default function ProductView({ product, looks, palette, siblings, sizeChart, lang, dict, initialColor, offers = [], shipping, policy }) {
  const cart = useCart()
  const router = useRouter()
  const d = dict.product
  const name = pick(product.name, lang)
  const description = pick(product.description, lang)
  // Preview copy sometimes has an uppercase heading on the same line as the paragraph.
  const paragraphs = description.replace(/^([A-Z -]{5,}) ([A-Z][a-z])/, '$1\n$2').split(/\n+/)
  const details = pick(product.details, lang)
  const [color, setColor] = useState(initialColor)
  const [size, setSize] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [needSize, setNeedSize] = useState(false)
  const [sticky, setSticky] = useState(false)
  const buttons = useRef(null)
  const choices = useRef(null)
  const sizes = sortSizes(product.sizes)
  const variants = product.variants.filter((v) => v.color === color)
  const variant = size && variantOf(product, color, size)
  const stock = variant ? variant.stock : variants.reduce((n, v) => n + v.stock, 0)
  const inCart = variant ? cart.items.find((l) => l.sku === variant.sku)?.quantity || 0 : 0
  const available = Math.max(0, Math.min(stock, MAX_PER_LINE) - inCart)
  // Preview availability flags aren't warehouse counts.
  const low = stock > 0 && (size ? stock <= LOW_STOCK : variants.every((v) => v.stock <= LOW_STOCK))
  const range = priceRange(product)
  const price = variant ? variantPrice(product, variant) : range.min
  const shownPrice = !variant && range.max > range.min ? fill(d.from, { price: formatPrice(price, lang) }) : formatPrice(price, lang)
  const colorName = pick(palette[color]?.name, lang)
  const photo = photosFor(product, color)[0]
  const { worn } = looks[color]
  const buttonText = !stock ? d.soldOut : !variant ? d.chooseSize : !available ? d.viewCart
    : /^one size$/i.test(size) ? d.addToCart : fill(d.addSize, { size })
  const policyLink = <Link className="text-link" href={`/${lang}/policies`}>{dict.policies.title}</Link>

  useEffect(() => {
    track('ViewContent', { content_type: 'product_group', content_ids: [product.slug], content_name: product.name.en, value: product.price, currency: CURRENCY })
    const observer = new IntersectionObserver(([entry]) => setSticky(entry.boundingClientRect.bottom <= 0))
    observer.observe(buttons.current)
    return () => observer.disconnect()
  }, [product.slug, product.name.en, product.price])

  function choose(s) {
    setSize(s)
    setNeedSize(false)
    setQuantity(1)
  }

  function add(buyNow = false) {
    if (!variant) {
      setNeedSize(true)
      choices.current.querySelector('button:enabled')?.focus({ preventScroll: true })
      choices.current.scrollIntoView({ block: 'center' })
      return
    }
    if (available) {
      const q = Math.min(quantity, available)
      cart.add(variant.sku, q, stock, { showPanel: !buyNow })
      track('AddToCart', contentsOf([{ sku: variant.sku, quantity: q }], price * q))
      setQuantity(1)
    } else if (!buyNow) cart.openCart()
    if (buyNow) router.push(`/${lang}/checkout`)
  }

  const addButton = (
    <button type="button" className="btn btn-primary add-button" disabled={!stock || !cart.ready} onClick={() => add()}>{buttonText}</button>
  )

  return (
    <div className="product-top">
      <Gallery key={color} product={product} photos={looks[color].photos} colorHex={palette[color]?.hex} name={name} lang={lang} dict={d} />
      <div className="buy">
        <div className="title-row">
          <h1 dir="auto">{name}</h1>
          <Save lang={lang} slug={product.slug} name={name} />
        </div>
        <div className="buy-price" aria-live="polite">
          <span className="buy-color">{colorName}</span>
          <span className="price">
            <span className="price-now">{shownPrice}</span>
            {product.compareAtPrice > price && <s className="price-was">{formatPrice(product.compareAtPrice, lang)}</s>}
          </span>
        </div>
        {offers.length > 0 && <ul className="product-offers" aria-label={d.offers}>{offers.map((name) => <li key={name}>{name}</li>)}</ul>}
        <div className="swatches" role="group" aria-label={d.color}>
          {siblings.length > 1 ? siblings.map((item) => (
            <Link key={item.slug} href={`/${lang}/products/${item.slug}`} className="swatch" aria-label={pick(item.name, lang)}
              style={{ backgroundColor: item.hex }} aria-current={item.slug === product.slug ? 'page' : undefined} />
          )) : product.colors.map((c) => (
            <button key={c} type="button" className="swatch" style={{ backgroundColor: palette[c]?.hex }}
              aria-pressed={color === c} aria-label={pick(palette[c]?.name, lang)} onClick={() => { setColor(c); choose(null) }} />
          ))}
        </div>
        <fieldset ref={choices}>
          <legend className="visually-hidden">{d.size}</legend>
          <div className="sizes">
            {sizes.map((s) => (
              <button type="button" key={s} className="size" disabled={stockOf(product, color, s) < 1}
                aria-pressed={s === size} onClick={() => choose(s)}>{/^one size$/i.test(s) ? d.oneSize : s}</button>
            ))}
          </div>
          {needSize && <p className="field-error" role="alert">{d.chooseSize}</p>}
          {SIZES.filter((s) => sizes.includes(s)).length >= 2 &&
            <SizeFinder dict={dict.sizeFinder} variants={variants} onChoose={choose} />}
        </fieldset>
        <div className="buy-row" ref={buttons}>
          <div className="stepper" role="group" aria-label={d.quantity}>
            <button type="button" aria-label={d.decrease} disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>−</button>
            <output aria-live="polite">{quantity}</output>
            <button type="button" aria-label={d.increase} disabled={!variant || quantity >= available} onClick={() => setQuantity(quantity + 1)}>+</button>
          </div>
          {addButton}
          <button className="btn btn-outline" type="button" onClick={() => add(true)} disabled={!stock || !cart.ready}>{d.buyNow}</button>
        </div>
        <p className={`stock-note${!stock ? ' out' : low ? ' low' : ''}`} aria-live="polite">
          {!stock ? d.soldOut : !low ? d.inStock : product.preview || !size ? d.lowStock : fill(d.onlyLeft, { n: stock })}
        </p>
        {worn && <Link href={worn.href} className="worn-with">
          <span className="worn-pic"><Figure picture={worn.picture} art={{}} label="" sizes="120px" /></span>
          <span>{d.wornWith}<strong>{worn.name}</strong></span>
          {worn.price}
        </Link>}
        <div className="description">
          {paragraphs.map((text, i) => <p key={i}>{text}</p>)}
          {details?.length > 0 && <ul>{details.map((text) => <li key={text}>{text}</li>)}</ul>}
        </div>
        <div className="product-details">
          <Detail title={d.shipping} open>{shipping && <p>{shipping}</p>}{policyLink}</Detail>
          {sizeChart && <Detail title={d.sizeChart}>
            <SizeChart chart={sizeChart} sizes={sizes} dict={dict.sizeChart} lang={lang} />
          </Detail>}
          <Detail title={d.policies}>{policy && <p>{policy}</p>}{policyLink}</Detail>
        </div>
      </div>
      {sticky && <div className="sticky-buy">
        {photo && <Image src={photo} width={46} height={56} alt="" />}
        <div><strong>{name}</strong><p>{colorName} {size} · {shownPrice}</p></div>
        {addButton}
      </div>}
    </div>
  )
}
