import Link from 'next/link'
import GarmentArt from '@/components/GarmentArt.js'
import { getDictionary, pick } from '@/lib/i18n.js'
import { colorOf } from '@/lib/catalog.js'
import { getCatalog } from '@/lib/source.js'
import { getSite } from '@/lib/site.js'
import { pageMeta } from '@/lib/seo.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  return pageMeta(lang, 'about', { title: getDictionary(lang).about.title })
}

export default async function About({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const site = getSite()
  const catalog = getCatalog()
  return (
    <div className="container text-page about">
      <div className="about-copy">
        <h1 className="page-title">{dict.about.title}</h1>
        {pick(site.about, lang).map((p) => <p key={p}>{p}</p>)}
        <Link href={`/${lang}/shop`} className="btn btn-primary">{dict.home.shopAll}</Link>
      </div>
      <div className="about-art" aria-hidden="true">
        <GarmentArt kind="hoodie" color={colorOf(catalog, 'black').hex} print="arch" view="back" label="" />
      </div>
    </div>
  )
}
