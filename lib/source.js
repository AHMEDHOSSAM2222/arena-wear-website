import sampleCatalog from '../data/sample-catalog.js'
import sampleSite from '../data/sample-site.js'
import { readJson, fileTime } from './storage.js'
import { heldStock } from './orders.js'

// Where the website's products and texts come from: what the Arena system
// last sent (storage/catalog.json, storage/site.json), or the samples
// until it has sent anything.
//
// The stock shown is the catalog's less what website orders hold that
// the catalog doesn't count yet (see orders.js), so the last piece can't
// be sold twice between two syncs.
export function getCatalog() {
  const live = readJson('catalog.json')
  if (!live) return sampleCatalog
  const held = heldStock(fileTime('catalog.json'))
  if (!Object.keys(held).length) return live
  return {
    ...live,
    products: live.products.map((p) => (p.variants.some((v) => held[v.sku]) ? {
      ...p,
      variants: p.variants.map((v) => (held[v.sku] ? { ...v, stock: Math.max(0, v.stock - held[v.sku]) } : v)),
    } : p)),
  }
}

export function getSite() {
  return readJson('site.json') || sampleSite
}

// True once the Arena system has sent the real products.
export const isLive = () => readJson('catalog.json') !== null

// Ordering is open once the Arena system has sent the real products and
// at least one governorate has a shipping price.
export const canOrder = () => isLive() && (process.env.ARENA_TRIAL === '1' && getSite().trial && !getSite().open && !getSite().instapay && process.env.STORAGE_DIR === process.cwd() + '/storage') && (getSite().shipping || []).length > 0

// Whether search engines are asked to stay away. The website is opened
// from Arena (Website → Connection); until then it is hidden. Anyone with
// the link can still open it and order. SITE_HIDDEN=1 on the server keeps
// it hidden whatever Arena says.
export const isHidden = () => ['1', 'true', 'yes'].includes(String(process.env.SITE_HIDDEN || '').toLowerCase())
  || getSite().open !== true
