'use client'

import Link from 'next/link'
import {Save} from './Saved.js'
import Fit from './Fit.js'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import GarmentArt from './GarmentArt.js'
import { useCart } from './CartProvider.js'
import { RulerIcon, CloseIcon } from './Icons.js'
import { pick, fill } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { LOW_STOCK, sortSizes, photosFor, variantPrice, priceRange } from '../lib/catalog.js'
import { track, CURRENCY } from '../lib/pixel.js'

// The top of a product page: photos on one side; colour, size, quantity
// and Add to cart on the other. Everything here follows the colour picked.

const VIEWS = ['front', 'back', 'detail']

// The chosen colour's photos, or the drawings when it has none.
function Gallery({ product, color, colorHex, name, dict }) {
  const strip = useRef(null)
  const [active, setActive] = useState(0)
  const photos = photosFor(product, color)
  const slides = photos.length ? photos.map((src) => ({ src })) : VIEWS.map((view) => ({ view }))
  // A new colour starts at its first photo.
  useEffect(() => {
    setActive(0)
    strip.current?.scrollTo({ left: 0 })
  }, [color])

  function show(i) {
    // scrollIntoView also works right to left (Arabic pages).
    strip.current?.children[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' })
  }
  function onScroll() {
    const el = strip.current
    if (!el) return
    const i = Math.round(Math.abs(el.scrollLeft) / el.clientWidth)
    if (i !== active) setActive(Math.min(slides.length - 1, i))
  }

  return (
    <div className="gallery">
      <div className="gallery-strip" ref={strip} onScroll={onScroll} tabIndex={0} aria-label={name}>
        {slides.map((s, i) => {
          const label = s.view ? fill(dict.imageOf, { name, view: dict.views[s.view] }) : fill(dict.photoCount, { i: i + 1, n: slides.length })
          return (
            <div className="gallery-slide" key={i}>
              {s.src ? <Image src={s.src} alt={label} fill sizes="(min-width: 900px) 55vw, 100vw" priority={i === 0} /> : <GarmentArt kind={product.kind} color={colorHex} print={product.print} view={s.view} wide={product.wide} label={label} />}
            </div>
          )
        })}
      </div>
      <div className="gallery-thumbs">
        {slides.map((s, i) => (
          <button
            type="button"
            key={i}
            className={`gallery-thumb${i === active ? ' active' : ''}`}
            aria-label={fill(dict.photoCount, { i: i + 1, n: slides.length })}
            aria-current={i === active}
            onClick={() => show(i)}
          >
            {s.src ? <Image src={s.src} alt="" fill sizes="80px" /> : <GarmentArt kind={product.kind} color={colorHex} print={product.print} view={s.view} wide={product.wide} label="" />}
          </button>
        ))}
      </div>
    </div>
  )
}

function SizeChart({ chart, sizes, dict, lang, onClose }) {
  const box = useRef(null)
  useEffect(() => {
    box.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('no-scroll') }
  }, [onClose])
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="size-chart-title" tabIndex={-1} ref={box} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="size-chart-title">{dict.title}</h2>
          <button type="button" className="icon-button" aria-label={dict.close} onClick={onClose}><CloseIcon /></button>
        </div>
        {chart.image ? <img src={chart.image} alt={dict.title} style={{ width: "100%" }} /> : <>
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
    </div>
  )
}

export default function ProductView({ product, palette, sizeChart, lang, dict, initialColor, perks }) {
  const cart = useCart()
  const name = pick(product.name, lang)
  const [color, setColor] = useState(initialColor)
  const [size, setSize] = useState(product.sizes.length === 1 ? product.sizes[0] : null)
  const [quantity, setQuantity] = useState(1)
  const [chartOpen, setChartOpen] = useState(false)
  const [needSize, setNeedSize] = useState(false)

  const sizes = sortSizes(product.sizes)
  const stockOf = (c, s) => product.variants.find((v) => v.color === c && v.size === s)?.stock ?? 0
  const colorHasStock = (c) => product.variants.some((v) => v.color === c && v.stock > 0)
  const stock = size ? stockOf(color, size) : null
  const variant = size ? product.variants.find((v) => v.color === color && v.size === size) : null
  const inCart = variant ? cart.items.find((l) => l.sku === variant.sku)?.quantity || 0 : 0
  const canAdd = stock != null ? Math.max(0, stock - inCart) : null
  const oneSize = sizes.length === 1

  // The Meta Pixel (when the website has one): this product was viewed.
  useEffect(() => {
    track('ViewContent', { content_type: 'product', content_ids: [product.slug], content_name: product.name.en, value: product.price, currency: CURRENCY })
  }, [product.slug]) // eslint-disable-line react-hooks/exhaustive-deps

  function pickColor(c) {
    setColor(c)
    setQuantity(1)
    // Keep the size if the new colour has it; otherwise choose again.
    if (size && !oneSize && stockOf(c, size) < 1) setSize(null)
  }

  function add() {
    if (!variant) {
      setNeedSize(true)
      document.querySelector('.sizes')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    if (!canAdd) return
    const q = Math.min(quantity, canAdd)
    cart.add(variant.sku, q, stock, { message: fill(dict.product.added, { name }), href: `/${lang}/cart`, cta: dict.product.viewCart })
    track('AddToCart', { content_type: 'product', content_ids: [product.slug], contents: [{ id: product.slug, quantity: q, item_price: variantPrice(product, variant) }], value: variantPrice(product, variant) * q, currency: CURRENCY })
    setQuantity(1)
  }

  const colorName = pick(palette[color]?.name, lang)
  // The chosen size's price; before a size is chosen, the lowest ("From")
  // when sizes differ.
  const range = priceRange(product)
  const shownPrice = variant
    ? formatPrice(variantPrice(product, variant), lang)
    : range.max > range.min ? fill(dict.product.from, { price: formatPrice(range.min, lang) }) : formatPrice(product.price, lang)

  return (
    <div className="product-top">
      <Gallery product={product} color={color} colorHex={palette[color]?.hex} name={name} dict={dict.product} />

      <div className="product-info">
        <div className="title-row"><h1 dir="auto" className="product-title">{name}</h1><Save lang={lang} slug={product.slug} name={name}/></div>
        <div className="product-price">
          <span className={product.compareAtPrice > product.price ? 'price-now on-sale' : 'price-now'}>{shownPrice}</span>
          {product.compareAtPrice > product.price && (
            <>
              <s className="price-was">{formatPrice(product.compareAtPrice, lang)}</s>
              <span className="badge badge-gold">{fill(dict.product.save, { pct: Math.round((1 - product.price / product.compareAtPrice) * 100) })}</span>
            </>
          )}
        </div>

        {product.slug==='burgundy-quarter-zipper-sweatshirt' && color==='burgundy' &&
          <Link prefetch={false} className="try-link" href={`/${lang}/fit`}><span lang="en" dir="ltr">✦ ARENA FIT AI</span>{lang==='ar'?'جرّبها على صورتك':'Virtual try-on'}</Link>}
        <fieldset className="option-group">
          <legend>{dict.product.color}: <strong>{colorName}</strong></legend>
          <div className="swatches">
            {product.colors.map((c) => {
              const out = !colorHasStock(c)
              return (
                <button
                  type="button"
                  key={c}
                  className={`swatch${c === color ? ' selected' : ''}${out ? ' out' : ''}`}
                  style={{ '--swatch': palette[c]?.hex }}
                  aria-pressed={c === color}
                  aria-label={`${pick(palette[c]?.name, lang)}${out ? ` — ${dict.product.soldOut}` : ''}`}
                  onClick={() => pickColor(c)}
                />
              )
            })}
          </div>
        </fieldset>

        {!oneSize ? (
          <fieldset className="option-group">
            <div className="option-head">
              <legend>{dict.product.size}{size ? <>: <strong>{size}</strong></> : null}</legend>
              {sizeChart && (
                <button type="button" className="link-button" onClick={() => setChartOpen(true)}>
                  <RulerIcon width={18} height={18} /> {dict.product.sizeChart}
                </button>
              )}
            </div>
            <div className={`sizes${needSize ? ' attention' : ''}`}>
              {sizes.map((s) => {
                const n = stockOf(color, s)
                return (
                  <button
                    type="button"
                    key={s}
                    className={`size${s === size ? ' selected' : ''}`}
                    disabled={n < 1}
                    aria-pressed={s === size}
                    aria-label={n < 1 ? `${s} — ${dict.product.soldOut}` : s}
                    onClick={() => { setSize(s); setNeedSize(false); setQuantity(1) }}
                  >
                    {s}
                  </button>
                )
              })}
            </div>
            <Fit lang={lang} guide={product.sizeChart} preview={!!product.preview} sizes={product.variants.filter(v=>v.color===color)}
              choose={s=>{setSize(s);setNeedSize(false);setQuantity(1)}}/>
            {needSize && <p className="field-error" role="alert">{dict.product.chooseSize}</p>}
          </fieldset>
        ) : (
          <p className="option-note">{dict.product.size}: <strong>{sizes[0] || dict.product.oneSize}</strong></p>
        )}

        <p className={`stock-note${stock != null && stock > 0 && stock <= LOW_STOCK ? ' low' : ''}`} aria-live="polite">
          {stock == null ? ' ' : stock < 1 ? dict.product.soldOut : !product.preview && stock <= LOW_STOCK ? fill(dict.product.onlyLeft, { n: stock }) : dict.product.inStock}
        </p>

        <div className="buy-row">
          <div className="stepper" role="group" aria-label={dict.product.quantity}>
            <button type="button" aria-label={dict.product.decrease} disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
            <output aria-live="polite">{quantity}</output>
            <button type="button" aria-label={dict.product.increase} disabled={canAdd != null && quantity >= canAdd} onClick={() => setQuantity((q) => q + 1)}>+</button>
          </div>
          <button type="button" className="btn btn-primary btn-block" onClick={add} disabled={stock != null && canAdd < 1}>
            {stock != null && stock < 1 ? dict.product.soldOut : !size ? (lang==='ar'?'اختار المقاس':'Select size') : dict.product.addToCart}
          </button>
        </div>

        <ul className="perk-lines">
          {perks.map((line, i) => <li key={i}>{line}</li>)}
        </ul>
      </div>

      {chartOpen && sizeChart && <SizeChart chart={sizeChart} sizes={sizes} dict={dict.sizeChart} lang={lang} onClose={() => setChartOpen(false)} />}
    </div>
  )
}
