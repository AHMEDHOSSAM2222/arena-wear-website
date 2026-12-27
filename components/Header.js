import Link from 'next/link'
import { pick, fill, otherLocale, getDictionary } from '../lib/i18n.js'
import { formatPrice } from '../lib/format.js'
import { Announcements, HeaderShell, CartButton, Menu } from './HeaderParts.js'
import { UserIcon } from './Icons.js'

// The ARENA logo: dark letters on white, white letters on dark.
export function Logo({ light = false, className = '' }) {
  return <img src={light ? '/arena-logo-light.png' : '/arena-logo.png'} alt="Arena" width="640" height="134" className={`logo ${light ? 'logo-light' : 'logo-dark'} ${className}`} />
}

export default function Header({ lang, site, catalog }) {
  const dict = getDictionary(lang)
  const collections = catalog.collections.map((c) => ({ href: `/${lang}/collections/${c.slug}`, label: pick(c.name, lang) }))
  const more = [
    { href: `/${lang}/shop`, label: dict.shop.allProducts },
    { href: `/${lang}/shop#search`, label: dict.nav.search },
    { href: `/${lang}/wishlist`, label: dict.nav.wishlist },
    { href: `/${lang}/track`, label: dict.footer.track },
    { href: `/${lang}/about`, label: dict.nav.about },
    { href: `/${lang}/contact`, label: dict.nav.contact },
  ]
  // The line from Arena takes turns: "Cash on delivery · Pay by InstaPay".
  const messages = [
    ...String(pick(site.announcement, lang) || '').split(/\s*[·|\n]\s*/),
    site.freeShippingAt > 0 ? fill(dict.freeShippingAbove, { price: formatPrice(site.freeShippingAt, lang) }) : '',
  ].filter(Boolean)

  return (
    <>
      <a href="#main" className="skip-link">{dict.skipToContent}</a>
      {messages.length > 0 && <Announcements messages={messages} />}
      <HeaderShell home={`/${lang}`}>
        <Menu dict={dict.nav} home={`/${lang}`} collections={collections} more={more}
          language={{ to: otherLocale(lang), text: dict.switchTo, label: dict.switchToLabel }} />
        <Link href={`/${lang}`} className="header-logo" aria-label={`${site.name} — ${dict.nav.home}`}><Logo /><Logo light /></Link>
        <div className="header-end">
          <Link href={`/${lang}/track`} className="icon-button" aria-label={dict.footer.track}><UserIcon /></Link>
          <CartButton lang={lang} label={dict.nav.cart} labelWithCount={dict.nav.cartWithCount} />
        </div>
      </HeaderShell>
    </>
  )
}
