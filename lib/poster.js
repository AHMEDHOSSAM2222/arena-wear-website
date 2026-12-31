import { LOCALES, pick } from './i18n.js'

// How a piece becomes a poster: the big word on it, the colour of its
// paper, and which of its photos it carries. Plain functions, used by the
// pages and the tests.

// Words every piece has, which say nothing on a poster. The colour is on
// the piece itself.
const PLAIN = {
  en: /^(arena|men|mens|women|womens|woman|top|fit|sweatshirt|sweatshirts|sweatpants|sweat|pants|t-shirt|tshirt|sleeve|short|long|with|and|the|bundle)$/i,
  ar: /^(ارينا|رجالي|حريمي|توب|تيشيرت|سويت|شيرت|بنطلون|بكم|كم|قصير|طويل|فيت|بقصه|مريحه|اوف|وايت|من|مع|في|و)$/,
}
const plainArabic = (word) => word.replace(/[ً-ْ]/g, '').replace(/[آأإ]/g, 'ا').replace(/ة$/, 'ه')
// "بربع سوستة" (with a quarter zipper) → "ربع سوستة".
const bareArabic = (word) => word.replace(/^[بو](?=ربع|رقبة|سحّ?اب|سوستة)/, '')

// "Burgundy Quarter Zipper Sweatshirt" → ["Quarter", "Zipper"]: two words at
// most, one to a line. A piece with no Arabic name has its English one here. `colors` are the names of the piece's colours.
export function posterWords(name, lang, colors = []) {
  const all = pick(name, lang).replace(/\(.*?\)/g, ' ').split(/[\s/+&,]+/).filter(Boolean)
  const skip = new Set(['off', ...colors.flatMap((c) => LOCALES.flatMap((l) => pick(c, l).toLowerCase().split(/[\s/]+/)))])
  const words = all.filter((word) => !skip.has(word.toLowerCase())
    && !PLAIN.en.test(word) && !PLAIN.ar.test(plainArabic(word)))
  // "V Neck" is one word on a poster, and so is "رقبة V".
  const joined = []
  for (const word of words.length ? words : all.slice(-1)) {
    if (joined.at(-1)?.length === 1) joined[joined.length - 1] += `-${word}`
    else if (word.length === 1 && /[ء-ي]/.test(joined.at(-1) || '')) joined[joined.length - 1] += ` ${word}`
    else joined.push(word)
  }
  return joined.slice(0, 2).map((word) => (lang === 'ar' ? bareArabic(word) : word))
}

// The size of the words, as a part of the poster's width, that lets the
// longest one fit on its line.
export const wordSize = (words) => Math.min(38, Math.round(1720 / Math.max(3, ...words.map((w) => w.length))) / 10)

function brightness(hex) {
  const n = parseInt(String(hex || '#999999').replace('#', ''), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return { value: 0.2126 * r + 0.7152 * g + 0.0722 * b, warm: r - b }
}

// The papers a piece can go on: never one it would disappear into, and
// photos with light around the hair only on light paper.
export function papersFor(hex, glow = false) {
  const { value, warm } = brightness(hex)
  if (value > 190) return warm > 60 ? ['black', 'burgundy'] : glow ? ['yellow', 'burgundy'] : ['black', 'burgundy', 'yellow']
  return ['paper', 'yellow']
}

// The paper on a piece's own page: the loudest one that suits it.
export function productPaper(hex, glow) {
  const choices = papersFor(hex, glow)
  return choices.includes('paper') || choices[0] === 'yellow' ? 'yellow' : 'burgundy'
}

// A paper for each piece in a row of posters, changing from one to the next.
// A photo shown whole (`framed`) goes on any of them.
export function papers(pieces) {
  const used = []
  return pieces.map(({ hex, glow, framed }) => {
    const choices = framed ? ['yellow', 'paper', 'black', 'burgundy'] : papersFor(hex, glow)
    const paper = [...choices].sort((a, b) => used.lastIndexOf(a) - used.lastIndexOf(b))[0]
    used.push(paper)
    return paper
  })
}

// The photo a poster carries, out of a colour's photos with their cut-outs:
// the first one that stands by itself. Trousers want the whole figure, the
// rest a closer one. With none, the first photo as it is.
export function posterPhoto(photos, whole = false) {
  const alone = photos.filter((p) => p.cut && !p.cut.top && !p.cut.side)
  const close = (p) => p.cut.width / p.cut.height > 0.42
  return alone.find((p) => close(p) !== whole) || alone[0] || photos.find((p) => p.cut && !p.cut.side) || photos[0] || null
}
