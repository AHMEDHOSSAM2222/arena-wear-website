import { redirect } from 'next/navigation'
import ShopPage from '@/components/ShopPage.js'
import { getDictionary, pick } from '@/lib/i18n.js'
import { collectionBySlug } from '@/lib/catalog.js'
import { getCatalog } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'

// Made on each visit, as the shop page is: it reads the filters in the
// address. Left to be decided while building, a website built before Arena
// sent its first collection took these pages for fixed ones, and every
// collection then answered with a server error.
export const dynamic = 'force-dynamic'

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
