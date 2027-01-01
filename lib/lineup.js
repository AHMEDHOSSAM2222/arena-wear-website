import { colorOf, defaultColor, isInStock } from './catalog.js'

// The photos in the design: everyone stands on one studio floor, without
// the photo's background. Which photo goes where, who stands in the row on
// the home page, and what they wear. Plain functions, used by the pages and
// the tests.

// Where a photo stops: a person head to shoes stands on the floor, one cut
// at the waist rises from the edge, trousers without the head hang from the
// top, and a close-up or a photo with its own background fills the space.
export const placeOf = (cut) => (!cut ? 'whole' : cut.side ? 'close' : cut.top ? 'from-top' : cut.bottom ? 'from-bottom' : 'stands')
const first = (photos, ...places) => places.map((place) => photos.find((p) => placeOf(p.cut) === place)).find(Boolean)

// The photo on a piece's card: from the waist up (not a whole person whose
// shoes touch the photo's edge), and trousers by themselves.
const waistUp = (p) => placeOf(p.cut) === 'from-bottom' && p.cut.width > p.cut.height * 0.45
export const cardPhoto = (photos, trousers = false) => (trousers
  ? first(photos, 'from-top', 'stands', 'from-bottom')
  : photos.find(waistUp) || first(photos, 'stands', 'from-bottom', 'from-top')) || photos[0] || null

// The order on its own page: the whole outfit first, then the card's photo.
export function pagePhotos(photos, trousers = false) {
  const order = [first(photos, 'stands'), cardPhoto(photos, trousers), ...photos]
  return [...new Set(order.filter(Boolean))]
}

// What the models wear with a piece in its photos, seen in the photos
// themselves. A piece not here stands with its own name only.
const BALLOON = ['balloon-fit-sweatpants', 'black']
const WIDE = 'woman-wide-leg-sweat-pants'
const WORN_WITH = {
  'burgundy-quarter-zipper-sweatshirt': BALLOON,
  'off-white-quarter-zipper': BALLOON,
  'half-zipper-hoodie': BALLOON,
  'burgundy-round-hoodie': BALLOON,
  'off-white-round-hoodie': BALLOON,
  'round-hoodie': BALLOON,
  'cardijen-blazer black': [WIDE, 'gray'],
  'cardijen-blazer brown': [WIDE, 'black'],
  'cardijen-polo black': [WIDE, 'gray'],
  'cardijen-polo brown': [WIDE, 'black'],
  [`${WIDE} black`]: ['cardijen-blazer', 'brown'],
  [`${WIDE} gray`]: ['cardijen-polo', 'black'],
}

// A piece's colour by its plain word, however Arena spells its key.
function colorCalled(catalog, product, word) {
  const words = (c) => `${c} ${colorOf(catalog, c).name.en}`.toLowerCase().replace(/grey/g, 'gray').split(/[^a-z]+/)
  return product.colors.find((c) => words(c).includes(word))
}

// The other piece in the photos of this one, when it can be bought:
// { product, color }, or null.
export function wornWith(catalog, product, color) {
  const plain = ['black', 'brown', 'gray'].find((word) => colorCalled(catalog, { colors: [color] }, word))
  const [slug, word] = WORN_WITH[product.slug] || WORN_WITH[`${product.slug} ${plain}`] || []
  const other = slug && catalog.products.find((p) => p.slug === slug)
  const otherColor = other && colorCalled(catalog, other, word)
  return otherColor && other.variants.some((v) => v.color === otherColor && v.stock > 0) ? { product: other, color: otherColor } : null
}

// This season's row as arranged by eye: the piece, the colour when it has
// more than one, and which of its standing photos. The third from the middle
// is the one picked when the page opens.
const ROW = [
  ['burgundy-round-hoodie'], [WIDE, 'gray', 1], ['half-zipper-hoodie'], ['off-white-round-hoodie'],
  ['burgundy-quarter-zipper-sweatshirt'], [WIDE, 'black'], ['round-hoodie'],
  ['burgundy-quarter-zipper-sweatshirt', null, 1], ['balloon-fit-sweatpants'], ['cardijen-polo', 'black'],
]
const MOST = 11
const ENOUGH = 3

// Who stands in the row: everyone in a full-length photo of a piece that can
// be bought. The arranged ones first, then the rest, each piece once before
// any comes twice. `pictures(product, color)` gives a colour's photos with
// their cut-outs. With too few to make a row, nobody.
export async function lineUp(catalog, products, pictures) {
  const seen = new Set()
  const standing = []
  for (const product of products.filter(isInStock)) {
    const colors = [...new Set([defaultColor(product), ...product.colors])]
      .filter((c) => product.variants.some((v) => v.color === c && v.stock > 0))
    for (const color of colors) {
      const photos = (await pictures(product, color)).filter((p) => placeOf(p.cut) === 'stands' && !seen.has(p.src))
      photos.forEach((p) => seen.add(p.src))
      if (photos.length) standing.push({ product, color, photos })
    }
  }
  const row = []
  const add = (who, n) => {
    const photo = who?.photos[n]
    if (photo && row.length < MOST && !row.some((p) => p.src === photo.src)) row.push({ product: who.product, color: who.color, ...photo })
  }
  for (const [slug, word, n = 0] of ROW) {
    add(standing.find((s) => s.product.slug === slug && (!word || s.color === colorCalled(catalog, s.product, word))), n)
  }
  const arranged = new Set(row.map((p) => `${p.product.slug} ${p.color}`))
  for (const who of standing) if (!arranged.has(`${who.product.slug} ${who.color}`)) add(who, 0)
  if (row.length < 7) for (const who of standing) add(who, 1)
  return row.length < ENOUGH ? [] : row
}
