import sampleCatalog from '../data/sample-catalog.js'
import sampleSite from '../data/sample-site.js'
import { readJson } from './storage.js'

// Where the website's products and texts come from: what the Arena system
// last sent (storage/catalog.json, storage/site.json), or the samples
// until it has sent anything.
export function getCatalog() {
  return readJson('catalog.json') || sampleCatalog
}

export function getSite() {
  return readJson('site.json') || sampleSite
}

// True once the Arena system has sent the real products.
export const isLive = () => readJson('catalog.json') !== null
