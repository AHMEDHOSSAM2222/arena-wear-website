import Link from 'next/link'
import { pick, otherLocale, getDictionary } from '../lib/i18n.js'
import { CartButton, LangSwitch, MobileMenu } from './HeaderParts.js'
import { SearchIcon } from './Icons.js'

export function Wordmark({ className = '' }) {
  return (
    <span className={`wordmark ${className}`} lang="en">
      ARENA<span className="wordmark-gap" aria-hidden="true"> </span>WEAR
    </span>
  )
}

export default function Header({ lang, site, catalog }) {
  const dict = getDictionary(lang)
  const other = otherLocale(lang)
  const links = [
    { href: `/${lang}/shop`, label: dict.nav.shop },
    { href: `/${lang}/shop?sort=new`, label: dict.nav.newArrivals },
    { href: `/${lang}/about`, label: dict.nav.about },
    { href: `/${lang}/contact`, label: dict.nav.contact },
  ]
  const collections = catalog.collections.map((c) => ({ href: `/${lang}/collections/${c.slug}`, label: pick(c.name, lang) }))

  return (
    <header className="site-header">
      <a href="#main" className="skip-link">{dict.skipToContent}</a>
      {site.announcement && <div className="announcement">{pick(site.announcement, lang)}</div>}
      <div className="header-bar container">
        <div className="header-start">
          <MobileMenu dict={dict.nav} links={[{ href: `/${lang}`, label: dict.nav.home }, ...links, { href: `/${lang}/shop#search`, label: dict.nav.search }]} collections={collections} />
          <nav className="main-nav" aria-label={dict.nav.menu}>
            <ul>
              {links.slice(0, 2).map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
              {collections.slice(0, 2).map((c) => <li key={c.href} className="wide-only"><Link href={c.href}>{c.label}</Link></li>)}
            </ul>
          </nav>
        </div>
        <Link href={`/${lang}`} className="header-logo" aria-label={`${site.name} — ${dict.nav.home}`}>
          {site.logo ? <img src={site.logo} alt={site.name} width="54" height="54" style={{ transform: "scale(1.65)" }} /> : <Wordmark />}
        </Link>
        <div className="header-end">
          <nav className="main-nav end" aria-label={dict.nav.about}>
            <ul>
              {links.slice(3).map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
            </ul>
          </nav>
          <Link href={`/${lang}/shop#search`} className="icon-button search-link" aria-label={dict.nav.search}><SearchIcon /></Link>
          <LangSwitch to={other} text={dict.switchTo} short={dict.switchToShort} label={dict.switchToLabel} />
          <CartButton lang={lang} label={dict.nav.cart} labelWithCount={dict.nav.cartWithCount} />
        </div>
      </div>
    </header>
  )
}
