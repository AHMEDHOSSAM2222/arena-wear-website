import { cutout } from './cutout.js'
import { photosFor } from './catalog.js'

// A colour's photos, each with its cut-out (null when it has none).
export const picturesOf = (product, color) => Promise.all(
  photosFor(product, color).map(async (src) => ({ src, cut: await cutout(src) })),
)
