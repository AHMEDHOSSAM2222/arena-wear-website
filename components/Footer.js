import Link from 'next/link'
import { pick, fill, getDictionary } from '../lib/i18n.js'
import { Wordmark } from './Header.js'

export default function Footer({ lang, site, catalog }) {
  const dict = getDictionary(lang)
  const policies = site.policies
  return (
    <footer className="site-footer">
      <div className="slogan-band" lang="en" dir="ltr">
        <p className="container"><span>No limits.</span> <span>Just Arena.</span></p>
      </div>
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link href={`/${lang}`} aria-label={site.name} className="footer-logo"><Wordmark /></Link>
          <p>{pick(site.tagline, lang)}</p>
          <p className="footer-pay">{dict.footer.payments}</p>
        </div>
        <div>
          <h2 className="footer-title">{dict.footer.shop}</h2>
          <ul>
            <li><Link href={`/${lang}/shop`}>{dict.shop.allProducts}</Link></li>
            {catalog.collections.map((c) => (
              <li key={c.slug}><Link href={`/${lang}/collections/${c.slug}`}>{pick(c.name, lang)}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="footer-title">{dict.footer.help}</h2>
          <ul>
            <li><Link href={`/${lang}/track`}>{dict.footer.track}</Link></li>
            <li><Link href={`/${lang}/contact`}>{dict.footer.contact}</Link></li>
            {Object.entries(policies).map(([key, p]) => (
              <li key={key}><Link href={`/${lang}/policies#${key}`}>{pick(p.title, lang)}</Link></li>
            ))}
            <li><Link href={`/${lang}/about`}>{dict.nav.about}</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="footer-title">{dict.contact.title}</h2>
          <ul className="footer-contact">
            {site.phone && <li><a href={`tel:${site.phone.replace(/\s+/g, '')}`} dir="ltr">{site.phone}</a></li>}
            <li>{pick(site.hours, lang)}</li>
            <li>{pick(site.store.address, lang)}</li>
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>{fill(dict.footer.rights, { year: new Date().getFullYear() })}</span>
      </div>
    </footer>
  )
}
