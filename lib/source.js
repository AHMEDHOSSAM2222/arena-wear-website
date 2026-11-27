import sampleCatalog from '../data/sample-catalog.js'

// Where the website's products come from. For now a sample; from phase 2
// the Arena system sends the products you publish, with their prices,
// photos and Warehouse stock, in the same shape (see catalog.js).
export function getCatalog() {
  return sampleCatalog
}
