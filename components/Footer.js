import Link from 'next/link'
import { pick, fill, getDictionary } from '../lib/i18n.js'
import { Logo } from './Header.js'

const SOCIAL = {
  instagram: ['Instagram', <><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" /></>],
  facebook: ['Facebook', <path fill="currentColor" d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z" />],
  tiktok: ['TikTok', <path fill="currentColor" d="M16.6 3h-3v12.2a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.6a5.7 5.7 0 1 0 4.8 5.6V9.1a7.3 7.3 0 0 0 4.2 1.3V7.4c-2.3 0-4.2-1.9-4.2-4.4z" />],
}

export default function Footer({ lang, site, catalog }) {
  const dict = getDictionary(lang)
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-top">
          <div className="footer-brand">
            <Link href={`/${lang}`} aria-label={site.name}><Logo light /></Link>
            <p>{pick(site.tagline, lang)}</p>
          </div>
          <nav className="footer-cols" aria-label={dict.nav.menu}>
            <div>
              <h2>{dict.nav.collections}</h2>
              <ul>{catalog.collections.slice(0, 2).map((c) => <li key={c.slug}><Link href={`/${lang}/collections/${c.slug}`}>{pick(c.name, lang)}</Link></li>)}</ul>
            </div>
            <div>
              <h2>{dict.footer.help}</h2>
              <ul>
                <li><Link href={`/${lang}/contact`}>{dict.footer.contact}</Link></li>
                <li><Link href={`/${lang}/policies`}>{dict.footer.refund}</Link></li>
                <li><Link href={`/${lang}/track`}>{dict.footer.track}</Link></li>
                <li><Link href={`/${lang}/shop#search`}>{dict.nav.search}</Link></li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="footer-bottom">
          <ul className="footer-social">
            {Object.entries(SOCIAL).filter(([key]) => site.socials?.[key]).map(([key, [name, icon]]) => (
              <li key={key}><a href={site.socials[key]} target="_blank" rel="noopener noreferrer" aria-label={name}><svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg></a></li>
            ))}
          </ul>
          <p>{fill(dict.footer.rights, { year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  )
}
