import { getDictionary, pick } from '@/lib/i18n.js'
import { getSite } from '@/lib/site.js'
import { pageMeta } from '@/lib/seo.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  return pageMeta(lang, 'policies', { title: getDictionary(lang).policies.title })
}

export default async function Policies({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const site = getSite()
  const entries = Object.entries(site.policies)
  return (
    <div className="container text-page policies">
      <h1 className="page-title">{dict.policies.title}</h1>
      <nav className="policy-tabs" aria-label={dict.policies.title}>
        {entries.map(([key, p]) => <a key={key} href={`#${key}`}>{pick(p.title, lang)}</a>)}
      </nav>
      {entries.map(([key, p]) => (
        <section key={key} id={key} className="policy">
          <h2>{pick(p.title, lang)}</h2>
          {pick(p.body, lang).map((line) => <p key={line}>{line}</p>)}
        </section>
      ))}
    </div>
  )
}
