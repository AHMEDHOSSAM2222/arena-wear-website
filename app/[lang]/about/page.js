import Link from 'next/link'
import Image from 'next/image'
import { posterOf } from '@/components/ProductCard.js'
import { getDictionary, pick } from '@/lib/i18n.js'
import { isInStock } from '@/lib/catalog.js'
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
  // The first piece whose photo has a cut-out stands on the poster.
  let model = null
  for (const product of getCatalog().products.filter(isInStock).slice(0, 8)) {
    model = (await posterOf(product, getCatalog())).front?.cut
    if (model) break
  }
  return (
    <div className="container text-page about">
      <div className="sheet about-copy">
        <h1>{dict.about.title}</h1>
        {pick(site.about, lang).map((p) => <p key={p}>{p}</p>)}
        <Link href={`/${lang}/shop`} className="btn btn-primary">{dict.home.shopAll}</Link>
      </div>
      <div className="poster on-yellow about-poster" aria-hidden="true">
        <div className="poster-sheet">
          <span className="hero-words">{dict.home.poster.map((word) => <span key={word}>{word}</span>)}</span>
          {model && <Image src={model.src} width={model.width} height={model.height} alt="" sizes="(min-width: 900px) 40vw, 90vw" />}
        </div>
      </div>
    </div>
  )
}
