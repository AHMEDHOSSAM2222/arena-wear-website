import Link from 'next/link'
import Figure from '@/components/Figure.js'
import { getDictionary, pick } from '@/lib/i18n.js'
import { lineUp } from '@/lib/lineup.js'
import { picturesOf } from '@/lib/pictures.js'
import { getCatalog, getSite } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  return pageMeta(lang, 'about', { title: getDictionary(lang).about.title })
}

export default async function About({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const site = getSite()
  // Someone from the row on the home page, when there is one.
  const catalog = getCatalog()
  const model = (await lineUp(catalog, catalog.products, picturesOf))[0]
  return (
    <div className="container text-page about">
      <div className="about-copy">
        <h1 className="page-title">{dict.about.title}</h1>
        {pick(site.about, lang).map((p) => <p key={p}>{p}</p>)}
        <Link href={`/${lang}/shop`} className="btn btn-primary">{dict.home.shopAll}</Link>
      </div>
      {model && <div className="stage"><Figure picture={model} label="" sizes="(min-width: 900px) 40vw, 90vw" /></div>}
    </div>
  )
}
