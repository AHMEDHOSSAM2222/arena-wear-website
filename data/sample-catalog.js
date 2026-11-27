// SAMPLE products, so the website can be seen before it is connected to
// the Arena system. From phase 2 the Arena system sends the real ones
// (the products you publish, with their photos, prices and stock) and
// this file is no longer used.

const colors = {
  black: { name: { en: 'Black', ar: 'أسود' }, hex: '#1B1A18' },
  white: { name: { en: 'Off-white', ar: 'أوف وايت' }, hex: '#F1EEE6' },
  grey: { name: { en: 'Grey melange', ar: 'رمادي' }, hex: '#A7A6A2' },
  sand: { name: { en: 'Sand', ar: 'بيج' }, hex: '#D5C3A1' },
  olive: { name: { en: 'Olive', ar: 'زيتي' }, hex: '#5E6248' },
  navy: { name: { en: 'Navy', ar: 'كحلي' }, hex: '#252C40' },
  burgundy: { name: { en: 'Burgundy', ar: 'نبيتي' }, hex: '#5C1F27' },
}

const collections = [
  { slug: 'hoodies', name: { en: 'Hoodies', ar: 'هوديز' }, art: { kind: 'hoodie', color: 'sand' } },
  { slug: 't-shirts', name: { en: 'T-shirts', ar: 'تيشيرتات' }, art: { kind: 'tee', color: 'white' } },
  { slug: 'sweatpants', name: { en: 'Sweatpants', ar: 'سويت بانتس' }, art: { kind: 'sweatpants', color: 'grey' } },
  { slug: 'jackets', name: { en: 'Jackets', ar: 'جواكت' }, art: { kind: 'varsity', color: 'navy' } },
  { slug: 'accessories', name: { en: 'Accessories', ar: 'إكسسوارات' }, art: { kind: 'cap', color: 'black' } },
]

const CODES = { black: 'BLK', white: 'WHT', grey: 'GRY', sand: 'SND', olive: 'OLV', navy: 'NVY', burgundy: 'BRG' }

// Steady made-up stock: most sizes have some, a few are sold out or low.
function stockFor(sku) {
  let h = 0
  for (const ch of sku) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const n = h % 13
  return n < 2 ? 0 : n < 4 ? n - 1 : n
}

function product({ code, colors: productColors, sizes, soldOut = [], ...rest }) {
  const variants = []
  for (const color of productColors) {
    for (const size of sizes) {
      const sku = `AW-${code}-${CODES[color]}-${size.replace(/\s+/g, '')}`
      variants.push({ sku, color, size, stock: soldOut.includes(`${color}/${size}`) ? 0 : stockFor(sku) })
    }
  }
  return { images: [], compareAtPrice: null, isNew: false, print: 'mark', colors: productColors, sizes, variants, ...rest }
}

const TOPS = ['S', 'M', 'L', 'XL', 'XXL']

const products = [
  product({
    code: 'CHD', slug: 'core-hoodie', collection: 'hoodies', kind: 'hoodie', fit: 'tops',
    name: { en: 'Core Hoodie', ar: 'هودي كور' },
    description: {
      en: 'Our everyday hoodie in heavy brushed fleece, with a roomy hood, a kangaroo pocket and the Arena mark on the chest.',
      ar: 'الهودي اليومي من خامة فليس تقيلة ومبطنة، بكابوتش واسع وجيب كانجرو وعلامة أرينا على الصدر.',
    },
    details: { en: ['Heavy brushed fleece', 'Relaxed fit', 'Ribbed cuffs and hem'], ar: ['فليس تقيل مبطن', 'قصة مريحة', 'أساور وحردة ريب'] },
    price: 1450, isNew: true, createdAt: '2026-11-20', colors: ['black', 'grey', 'sand'], sizes: TOPS, print: 'mark',
  }),
  product({
    code: 'AHD', slug: 'arch-hoodie', collection: 'hoodies', kind: 'hoodie', fit: 'tops',
    name: { en: 'Arch Hoodie', ar: 'هودي آرش' },
    description: {
      en: 'Heavyweight hoodie with the Arena Wear arch printed large across the back.',
      ar: 'هودي تقيل عليه طبعة أرينا وير كبيرة على الضهر.',
    },
    details: { en: ['Heavyweight fleece', 'Large back print', 'Oversized fit'], ar: ['فليس تقيل', 'طبعة كبيرة على الضهر', 'قصة أوفر سايز'] },
    price: 1600, isNew: true, createdAt: '2026-11-18', colors: ['black', 'navy', 'olive'], sizes: TOPS, print: 'arch',
  }),
  product({
    code: 'ZHD', slug: 'zip-hoodie', collection: 'hoodies', kind: 'zip', fit: 'tops',
    name: { en: 'Zip Hoodie', ar: 'هودي بسوستة' },
    description: {
      en: 'Full-zip hoodie for layering, with side pockets and a lined hood.',
      ar: 'هودي بسوستة كاملة، بجيوب جانبية وكابوتش مبطن.',
    },
    details: { en: ['Metal zip', 'Lined hood', 'Regular fit'], ar: ['سوستة معدن', 'كابوتش مبطن', 'قصة عادية'] },
    price: 1750, createdAt: '2026-10-02', colors: ['black', 'grey'], sizes: TOPS, print: 'mark',
  }),
  product({
    code: 'ETE', slug: 'essential-tee', collection: 't-shirts', kind: 'tee', fit: 'tops',
    name: { en: 'Essential Tee', ar: 'تيشيرت إسنشيال' },
    description: {
      en: 'A clean everyday tee in thick combed cotton that keeps its shape wash after wash.',
      ar: 'تيشيرت يومي من قطن ممشط تقيل، بيحافظ على شكله غسلة بعد غسلة.',
    },
    details: { en: ['100% combed cotton', 'Regular fit', 'Small chest mark'], ar: ['قطن ممشط 100٪', 'قصة عادية', 'علامة صغيرة على الصدر'] },
    price: 650, createdAt: '2026-09-15', colors: ['black', 'white', 'grey', 'olive'], sizes: TOPS, print: 'mark',
  }),
  product({
    code: 'WTE', slug: 'wordmark-tee', collection: 't-shirts', kind: 'tee', fit: 'tops',
    name: { en: 'Wordmark Tee', ar: 'تيشيرت وورد مارك' },
    description: {
      en: 'The Arena Wear wordmark across the chest, on a heavyweight cotton tee.',
      ar: 'اسم أرينا وير على الصدر، على تيشيرت قطن تقيل.',
    },
    details: { en: ['Heavyweight cotton', 'Boxy fit', 'Chest print'], ar: ['قطن تقيل', 'قصة بوكسي', 'طبعة على الصدر'] },
    price: 750, isNew: true, createdAt: '2026-11-22', colors: ['black', 'white', 'sand'], sizes: TOPS, print: 'wordmark',
  }),
  product({
    code: 'OTE', slug: 'oversized-tee', collection: 't-shirts', kind: 'tee', fit: 'tops',
    name: { en: 'Oversized Tee', ar: 'تيشيرت أوفر سايز' },
    description: {
      en: 'Dropped shoulders and a longer body for a loose, easy fit.',
      ar: 'كتف نازل وطول أكبر لقصة واسعة ومريحة.',
    },
    details: { en: ['Heavyweight cotton', 'Oversized fit', 'Back print'], ar: ['قطن تقيل', 'قصة أوفر سايز', 'طبعة على الضهر'] },
    price: 850, compareAtPrice: 950, createdAt: '2026-08-10', colors: ['black', 'white', 'burgundy'], sizes: TOPS, print: 'arch',
  }),
  product({
    code: 'LTE', slug: 'long-sleeve-tee', collection: 't-shirts', kind: 'longsleeve', fit: 'tops',
    name: { en: 'Long Sleeve Tee', ar: 'تيشيرت كم طويل' },
    description: {
      en: 'A long sleeve tee for cooler evenings, with ribbed cuffs.',
      ar: 'تيشيرت كم طويل للأيام الأبرد، بأساور ريب.',
    },
    details: { en: ['Combed cotton', 'Regular fit', 'Ribbed cuffs'], ar: ['قطن ممشط', 'قصة عادية', 'أساور ريب'] },
    price: 800, createdAt: '2026-10-20', colors: ['black', 'white'], sizes: TOPS, print: 'mark',
  }),
  product({
    code: 'CSW', slug: 'core-sweatpants', collection: 'sweatpants', kind: 'sweatpants', fit: 'bottoms',
    name: { en: 'Core Sweatpants', ar: 'سويت بانتس كور' },
    description: {
      en: 'Tapered fleece sweatpants with a drawstring waist and ribbed cuffs. Pairs with the Core Hoodie.',
      ar: 'سويت بانتس فليس بقصة ضيقة من تحت، بوسط برباط وأساور ريب. بيتلبس مع هودي كور.',
    },
    details: { en: ['Brushed fleece', 'Tapered leg', 'Two side pockets'], ar: ['فليس مبطن', 'رجل ضيقة من تحت', 'جيبين جانبيين'] },
    price: 1150, createdAt: '2026-10-05', colors: ['black', 'grey', 'navy'], sizes: TOPS, print: 'mark',
  }),
  product({
    code: 'WSW', slug: 'wide-leg-sweatpants', collection: 'sweatpants', kind: 'sweatpants', fit: 'bottoms',
    name: { en: 'Wide-Leg Sweatpants', ar: 'سويت بانتس واسع' },
    description: {
      en: 'Straight, wide-leg sweatpants with an open hem, in heavy fleece.',
      ar: 'سويت بانتس برجل واسعة ومفتوحة من تحت، من فليس تقيل.',
    },
    details: { en: ['Heavy fleece', 'Wide straight leg', 'Open hem'], ar: ['فليس تقيل', 'رجل واسعة مستقيمة', 'من غير أساور'] },
    price: 1250, isNew: true, createdAt: '2026-11-15', colors: ['black', 'sand'], sizes: TOPS, print: 'none', wide: true,
  }),
  product({
    code: 'VJK', slug: 'varsity-jacket', collection: 'jackets', kind: 'varsity', fit: 'tops',
    name: { en: 'Varsity Jacket', ar: 'جاكيت فارسيتي' },
    description: {
      en: 'A wool-blend varsity jacket with contrast sleeves, snap buttons and striped ribbing.',
      ar: 'جاكيت فارسيتي من خامة صوف، بأكمام بلون مختلف وزراير كبس وريب مقلم.',
    },
    details: { en: ['Wool-blend body', 'Snap buttons', 'Quilted lining'], ar: ['جسم من خامة صوف', 'زراير كبس', 'بطانة مبطنة'] },
    price: 2450, createdAt: '2026-11-01', colors: ['navy', 'black'], sizes: TOPS, print: 'mark',
  }),
  product({
    code: 'WBK', slug: 'windbreaker', collection: 'jackets', kind: 'windbreaker', fit: 'tops',
    name: { en: 'Windbreaker', ar: 'ويند بريكر' },
    description: {
      en: 'Light, water-resistant shell with a hood that packs into the collar.',
      ar: 'جاكيت خفيف ضد المية، بكابوتش بيتطبق جوه الياقة.',
    },
    details: { en: ['Water-resistant nylon', 'Packable hood', 'Elastic cuffs'], ar: ['نايلون ضد المية', 'كابوتش بيتطبق', 'أساور أستك'] },
    price: 1850, compareAtPrice: 2100, createdAt: '2026-09-01', colors: ['black', 'olive'], sizes: TOPS, print: 'mark',
  }),
  product({
    code: 'CAP', slug: 'arena-cap', collection: 'accessories', kind: 'cap', fit: 'none',
    name: { en: 'Arena Cap', ar: 'كاب أرينا' },
    description: {
      en: 'Six-panel cotton cap with an embroidered mark and an adjustable strap.',
      ar: 'كاب قطن بعلامة مطرزة وحزام بيتظبط.',
    },
    details: { en: ['Cotton twill', 'Embroidered mark', 'Adjustable strap'], ar: ['قطن تويل', 'علامة مطرزة', 'حزام بيتظبط'] },
    price: 450, createdAt: '2026-08-20', colors: ['black', 'sand', 'navy'], sizes: ['One size'], print: 'mark',
  }),
  product({
    code: 'TOT', slug: 'canvas-tote', collection: 'accessories', kind: 'tote', fit: 'none',
    name: { en: 'Canvas Tote', ar: 'شنطة توت كانفاس' },
    description: {
      en: 'A sturdy canvas tote with long handles and the Arena Wear wordmark.',
      ar: 'شنطة توت كانفاس متينة بيد طويلة واسم أرينا وير.',
    },
    details: { en: ['Heavy canvas', 'Inside pocket', '40 × 38 cm'], ar: ['كانفاس تقيل', 'جيب من جوه', '40 × 38 سم'] },
    price: 380, createdAt: '2026-07-01', colors: ['sand', 'black'], sizes: ['One size'], print: 'wordmark',
    soldOut: ['black/One size'],
  }),
]

// Sample size charts (centimetres, garment laid flat). From phase 2 each
// product type gets your own measurements.
const sizeCharts = {
  tops: {
    columns: ['chest', 'length', 'sleeve'],
    rows: { S: [54, 68, 61], M: [57, 70, 62], L: [60, 72, 63], XL: [63, 74, 64], XXL: [66, 76, 65] },
  },
  bottoms: {
    columns: ['waist', 'hip', 'length'],
    rows: { S: [35, 50, 100], M: [37, 52, 102], L: [39, 54, 104], XL: [41, 56, 106], XXL: [43, 58, 108] },
  },
}

export default { colors, collections, products, sizeCharts }
