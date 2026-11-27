import { notFound } from 'next/navigation'
import ShopPage from '@/components/ShopPage.js'
import { getDictionary, pick, LOCALES } from '@/lib/i18n.js'
import { collectionBySlug } from '@/lib/catalog.js'
import { getCatalog } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'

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
  if (!collection) notFound()
  return <ShopPage lang={lang} searchParams={await searchParams} collection={collection} />
}
