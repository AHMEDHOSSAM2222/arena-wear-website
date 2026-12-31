import {delivery,returns} from '@/lib/delivery.js'
import { getDictionary, pick } from '@/lib/i18n.js'
import { formatPrice } from '@/lib/format.js'
import { pageMeta } from '@/lib/seo.js'
import { getSite } from '@/lib/source.js'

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
      <h1 className="wall-title">{dict.policies.title}</h1>
      <div className="sheet">
      <p>{delivery(site,lang)}</p>
      <p>{returns(site,lang)}</p>
      <nav className="policy-tabs" aria-label={dict.policies.title}>
        {entries.map(([key, p]) => <a key={key} href={`#${key}`}>{pick(p.title, lang)}</a>)}
      </nav>
      {entries.map(([key, p]) => (
        <section key={key} id={key} className="policy">
          <h2>{pick(p.title, lang)}</h2>
          {p.image && <img src={p.image} alt={pick(p.title, lang)} style={{ maxWidth: "100%" }} />}
          {pick(p.body, lang).map((line) => <p key={line}>{line}</p>)}
          {key === 'shipping' && site.shipping?.length > 0 && (
            <table className="ship-table">
              <caption>{dict.policies.shippingPrices}</caption>
              <thead><tr><th scope="col">{dict.policies.governorate}</th><th scope="col">{dict.policies.price}</th></tr></thead>
              <tbody>
                {site.shipping.map((g) => (
                  <tr key={g.name.en}><th scope="row">{pick(g.name, lang)}</th><td>{formatPrice(g.price, lang)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
      </div>
    </div>
  )
}
