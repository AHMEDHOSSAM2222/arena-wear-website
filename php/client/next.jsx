// What the components use from Next.js, for the PHP website: links are plain
// links, and moving to another page is a normal page load.

import { showShop } from './islands.jsx'

export const Link = (props) => <a {...props} />

export const usePathname = () => window.location.pathname

const router = {
  push: (url) => window.location.assign(url),
  replace: showUrl,
}
export const useRouter = () => router

// A filter in the shop: the new page is fetched and its results take the
// place of the old ones, where the visitor is on the page.
let asking = null
async function showUrl(url) {
  asking?.abort()
  const mine = asking = new AbortController()
  const controls = document.querySelector('.shop-controls')
  controls.setAttribute('aria-busy', 'true')
  try {
    const r = await fetch(url, { signal: mine.signal })
    if (!r.ok) throw new Error(String(r.status))
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html')
    if (asking !== mine) return
    window.history.replaceState(window.history.state, '', url)
    showShop(doc)
    controls.setAttribute('aria-busy', 'false')
  } catch (error) {
    if (error.name !== 'AbortError') window.location.assign(url)
  }
}

export default Link
