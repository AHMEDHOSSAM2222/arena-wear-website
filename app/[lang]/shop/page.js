import ShopPage from '@/components/ShopPage.js'
import { getDictionary } from '@/lib/i18n.js'
import { pageMeta } from '@/lib/seo.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  return pageMeta(lang, 'shop', { title: dict.shop.allProducts, description: dict.meta.description })
}

export default async function Shop({ params, searchParams }) {
  const { lang } = await params
  return <ShopPage lang={lang} searchParams={await searchParams} />
}
