import { redirect } from 'next/navigation'
import ShopPage from '@/components/ShopPage.js'
import { getDictionary, pick, LOCALES } from '@/lib/i18n.js'
import { collectionBySlug } from '@/lib/catalog.js'
import { getCatalog } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'

// A collection Arena publishes after the website was built has its page made
// on its first visit; an address that isn't one goes elsewhere (below).
export const dynamicParams = true

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => getCatalog().collections.map((c) => ({ lang, slug: c.slug })))
}

export async function generateMetadata({ params }) {
  const { lang, slug } = await params
  const collection = collectionBySlug(getCatalog(), slug)
  if (!collection) return {}
  return pageMeta(lang, `collections/${slug}`, { title: pick(collection.name, lang), description: getDictionary(lang).meta.description })
}

export default async function Collection({ params, searchParams }) {
  const { lang, slug } = await params
  const collection = collectionBySlug(getCatalog(), slug)
  // An address that isn't a collection here (an old Shopify one): the shop.
  if (!collection) redirect(`/${lang}/shop`)
  return <ShopPage lang={lang} searchParams={await searchParams} collection={collection} />
}
