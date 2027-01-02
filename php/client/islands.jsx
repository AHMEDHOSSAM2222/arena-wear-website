// The parts of a page that come alive: PHP writes each of them as it first
// looks, with its props in #islands, and its component from components/
// takes over the same element.

import { render, hydrate } from 'preact'
import { SavedProvider, SavedGrid } from '../../components/Saved.js'
import { PurchaseEvent } from '../../components/MetaPixel.js'
import PieceCard from '../../components/PieceCard.js'
import Pieces from '../../components/Pieces.js'
import LineUp from '../../components/LineUp.js'
import Intro from '../../components/Intro.js'
import ProductView from '../../components/ProductView.js'
import ShopControls from '../../components/ShopControls.js'
import CartView from '../../components/CartView.js'
import CheckoutView from '../../components/CheckoutView.js'
import TrackView from '../../components/TrackView.js'
import ReviewForm from '../../components/ReviewForm.js'
import { CartPanel } from './cart.jsx'

const Price = ({ now, was }) => (
  <span className="price "><span className="price-now">{now}</span>{was && <s className="price-was">{was}</s>}</span>
)
const Card = ({ price, rating, ...card }) => (
  <PieceCard {...card} price={<Price {...price} />}>
    {rating && <p className="review-count">{`★ ${rating[0]} `}<span>{rating[1]}</span></p>}
  </PieceCard>
)
const Cards = ({ cards }) => <div className="product-grid">{cards.map((c) => <Card key={c.slug} {...c} />)}</div>
const bySlug = (cards) => Object.fromEntries(Object.entries(cards).map(([slug, c]) => [slug, <Card key={slug} {...c} />]))

const ISLANDS = {
  grid: Cards,
  pieces: ({ cards, all, ...rest }) => (
    <Pieces {...rest} cards={cards.map(({ part, card }) => ({ part, card: <Card key={card.slug} {...card} /> }))}>
      <a href={all.href} className="btn btn-outline view-all">{all.text}</a>
    </Pieces>
  ),
  lineup: LineUp,
  intro: Intro,
  product: ({ looks, ...rest }) => {
    for (const look of Object.values(looks)) if (look.worn?.price.now) look.worn.price = <Price {...look.worn.price} />
    return <SavedProvider><ProductView {...rest} looks={looks} /></SavedProvider>
  },
  shop: ShopControls,
  cart: ({ cards, suggestions: more, ...rest }) => (
    <CartView {...rest} cards={bySlug(cards)} recommendations={more && (
      <section className="cart-suggestions">
        <div className="section-head"><h2 className="page-title">{more.title}</h2><a className="btn btn-outline" href={more.href}>{more.all}</a></div>
        <Cards cards={more.cards} />
      </section>
    )} />
  ),
  bag: ({ view, ...rest }) => <CartPanel {...rest}><CartView {...view} /></CartPanel>,
  checkout: CheckoutView,
  track: TrackView,
  review: ReviewForm,
  saved: ({ cards, lang }) => <SavedProvider><SavedGrid lang={lang} cards={bySlug(cards)} /></SavedProvider>,
  purchase: PurchaseEvent,
}

const mounted = [] // { element, root, name }

// A component takes the element's own place, not the inside of it.
function place(element) {
  const parent = element.parentNode
  const after = element.nextSibling
  const insert = (child, before) => parent.insertBefore(child, before || after)
  return {
    nodeType: 1, parentNode: parent, ownerDocument: document, namespaceURI: parent.namespaceURI,
    firstChild: element, childNodes: [element], insertBefore: insert, appendChild: insert,
    contains: (child) => parent.contains(child), removeChild: (child) => parent.removeChild(child),
  }
}

export const islandsOf = (doc) => JSON.parse(doc.getElementById('islands').textContent)

export function wake(within, list) {
  for (const element of within.querySelectorAll('[data-island]')) {
    const { name, props } = list[element.dataset.island]
    const Part = ISLANDS[name]
    const root = place(element)
    hydrate(<Part {...props} />, root)
    mounted.push({ element, root, name })
  }
}

// The ones without an element of their own in the page.
export function wakeRest(list) {
  for (const { name, props } of list.filter((i) => i.name === 'bag' || i.name === 'purchase')) {
    const Part = ISLANDS[name]
    const root = document.createElement('div')
    document.body.append(root)
    render(<Part {...props} />, root)
  }
}

// The shop after a filter: the same controls with what the new page says,
// and its results in place of the old ones.
export function showShop(doc) {
  const list = islandsOf(doc)
  const controls = mounted.find((m) => m.name === 'shop')
  const old = document.querySelector('.shop-results')
  for (const m of mounted.filter((one) => old.contains(one.element))) {
    render(null, m.root)
    mounted.splice(mounted.indexOf(m), 1)
  }
  const results = document.importNode(doc.querySelector('.shop-results'), true)
  old.replaceWith(results)
  document.querySelector('.page-title').textContent = doc.querySelector('.page-title').textContent
  render(<ShopControls {...list.find((i) => i.name === 'shop').props} />, controls.root)
  wake(results, list)
}
