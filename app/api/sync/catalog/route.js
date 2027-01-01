import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { authorized, checkPayload, SyncError } from '../../../../lib/sync.js'
import { writeJson, readJson, hasMedia } from '../../../../lib/storage.js'
import { KEYS, checkKeys } from '../../../../lib/meta.js'
import { sendPurchases } from '../../../../lib/conversions.js'
import { failure, denied, readBody } from '../respond.js'

// The Arena system sends the published products and the shop's details.
// Saved only when every photo they use is already on the website.
export async function POST(request) {
  try {
    if (!authorized(request)) return denied()
    const raw = await readBody(request, 20 * 1024 * 1024)
    let body
    try { body = JSON.parse(raw.toString('utf8')) } catch { throw new SyncError('Not valid JSON') }
    const { catalog, site, media } = checkPayload(body)
    const missing = media.filter((name) => !hasMedia(name))
    if (missing.length) throw new SyncError(`${missing.length} photo(s) not uploaded yet`, 409, { missing })
    const keys = checkKeys(body.keys)
    const changed = keys && (keys.metaToken !== (readJson(KEYS)?.metaToken ?? null) || site.metaPixel !== (readJson('site.json')?.metaPixel ?? null))
    writeJson('site.json', site)
    if (changed) {
      writeJson(KEYS, keys)
      after(() => sendPurchases({ again: true }))
    }
    writeJson('catalog.json', catalog)
    // Every page is built again from the new catalog on its next visit.
    revalidatePath('/[lang]', 'layout')
    revalidatePath('/sitemap.xml')
    return Response.json({ ok: true, products: catalog.products.length, savedAt: new Date().toISOString() })
  } catch (err) {
    return failure(err)
  }
}
