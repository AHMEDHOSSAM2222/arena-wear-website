import Link from 'next/link'
import { pick, fill, otherLocale, getDictionary } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { automaticOffers } from '../lib/offers.js'
import { Announcements, HeaderShell, CartButton, LangSwitch, Menu } from './HeaderParts.js'

// The ARENA logo: white letters on dark, dark letters on light.
export function Logo({ light = false, className = '' }) {
  return <img src={light ? '/arena-logo-light.png' : '/arena-logo.png'} alt="Arena" width="640" height="134" className={`logo ${className}`} />
}

// The links in the bar: the season, men, women, then whatever comes next.
function mainCollections(collections) {
  const people = ['men', 'woman', 'women'].map((slug) => collections.find((c) => c.slug === slug))
  return [...new Set([collections[0], ...people, ...collections].filter(Boolean))].slice(0, 3)
}

export default function Header({ lang, site, catalog }) {
  const dict = getDictionary(lang)
  const link = (c) => ({ href: `/${lang}/collections/${c.slug}`, label: pick(c.name, lang) })
  const all = { href: `/${lang}/shop`, label: dict.shop.allProducts }
  const search = { href: `/${lang}/shop#search`, label: dict.nav.search }
  const more = [
    all,
    search,
    { href: `/${lang}/wishlist`, label: dict.nav.wishlist },
    { href: `/${lang}/track`, label: dict.footer.track },
    { href: `/${lang}/about`, label: dict.nav.about },
    { href: `/${lang}/contact`, label: dict.nav.contact },
  ]
  const language = { to: otherLocale(lang), text: dict.switchTo, label: dict.switchToLabel }
  // The line from Arena takes turns: "Cash on delivery · Pay by InstaPay",
  // then the offers that need no code.
  const messages = [
    ...String(pick(site.announcement, lang) || '').split(/\s*[·|\n]\s*/),
    site.freeShippingAt > 0 ? fill(dict.freeShippingAbove, { price: formatPrice(site.freeShippingAt, lang) }) : '',
    ...automaticOffers(site.offers).map((o) => pick(o.name, lang)),
  ].filter(Boolean)

  return (
    <>
      <a href="#main" className="skip-link">{dict.skipToContent}</a>
      {messages.length > 0 && <Announcements messages={messages} />}
      <HeaderShell>
        <div className="header-start">
          <Menu dict={dict.nav} home={`/${lang}`} collections={catalog.collections.map(link)} more={more} language={language} />
          <nav className="header-links" aria-label={dict.nav.collections}>
            {[...mainCollections(catalog.collections).map(link), all].map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
          </nav>
        </div>
        <Link href={`/${lang}`} className="header-logo" aria-label={`${site.name} — ${dict.nav.home}`}><Logo light /></Link>
        <div className="header-end">
          <div className="header-links">
            <Link href={search.href}>{search.label}</Link>
            <LangSwitch {...language} />
          </div>
          <CartButton lang={lang} label={dict.nav.cart} labelWithCount={dict.nav.cartWithCount} />
        </div>
      </HeaderShell>
    </>
  )
}
