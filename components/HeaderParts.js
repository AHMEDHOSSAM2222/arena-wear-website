'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCart } from './CartProvider.js'
import { BagIcon, MenuIcon, CloseIcon } from './Icons.js'
import { LOCALE_COOKIE, localizedPath } from '../lib/i18n.js'

// The bits of the header that react to the visitor: the cart count, the
// language switch (same page, other language) and the phone menu.

export function CartButton({ lang, label, labelWithCount }) {
  const { count, ready } = useCart()
  const shown = ready ? count : 0
  return (
    <Link href={`/${lang}/cart`} className="icon-button cart-button" aria-label={shown ? labelWithCount.replace('{n}', shown) : label}>
      <BagIcon />
      {shown > 0 && <span className="cart-count" aria-hidden="true">{shown > 99 ? '99+' : shown}</span>}
    </Link>
  )
}

export function LangSwitch({ to, text, short, label }) {
  const pathname = usePathname()
  const href = localizedPath(pathname, to)
  // A full page load, so the page turns to the other direction cleanly;
  // the choice is remembered for the next visit.
  function remember(e) {
    document.cookie = `${LOCALE_COOKIE}=${to}; path=/; max-age=31536000; samesite=lax`
    e.currentTarget.href = href + window.location.search
  }
  return (
    <a href={href} hrefLang={to} lang={to} className="lang-switch" onClick={remember} aria-label={label}>
      <span className="lang-long">{text}</span>
      <span className="lang-short" aria-hidden="true">{short}</span>
    </a>
  )
}

export function MobileMenu({ dict, links, collections }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('no-scroll')
    }
  }, [open])

  return (
    <>
      <button type="button" className="icon-button menu-button" aria-label={dict.openMenu} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(true)}>
        <MenuIcon />
      </button>
      <div className={`drawer-backdrop${open ? ' open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <nav id="mobile-menu" className={`drawer drawer-start${open ? ' open' : ''}`} aria-label={dict.menu} aria-hidden={!open} inert={!open}>
        <div className="drawer-head">
          <span className="drawer-title">{dict.menu}</span>
          <button type="button" className="icon-button" aria-label={dict.closeMenu} onClick={() => setOpen(false)}><CloseIcon /></button>
        </div>
        <ul className="drawer-links">
          {links.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}
        </ul>
        <div className="drawer-section-title">{dict.collections}</div>
        <ul className="drawer-links small">
          {collections.map((c) => <li key={c.href}><Link href={c.href}>{c.label}</Link></li>)}
        </ul>
      </nav>
    </>
  )
}
