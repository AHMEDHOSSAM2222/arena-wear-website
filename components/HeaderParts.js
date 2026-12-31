'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCart } from './CartProvider.js'
import { MenuIcon, CloseIcon, PlusIcon } from './Icons.js'
import { LOCALE_COOKIE, localizedPath } from '../lib/i18n.js'

// The parts of the header that react to the visitor: the messages taking
// turns, the bar that hides while reading down, the menu, and the bag.

export function Announcements({ messages }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (messages.length < 2) return undefined
    const timer = setInterval(() => setShown((i) => (i + 1) % messages.length), 4000)
    return () => clearInterval(timer)
  }, [messages.length])
  return (
    <div className="announcement">
      {messages.map((m, i) => <p key={i} aria-hidden={i !== shown} className={i === shown ? 'shown' : ''}>{m}</p>)}
    </div>
  )
}

// The bar goes away while reading down and comes back on the way up.
export function HeaderShell({ children }) {
  const pathname = usePathname()
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) <= 6 && y >= 60) return
      setHidden(y >= 60 && y > last)
      last = y
    }
    setHidden(false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])
  return <header className={`site-header${hidden ? ' hidden' : ''}`}>{children}</header>
}

export function CartButton({ lang, label, labelWithCount }) {
  const { count, ready, openCart } = useCart()
  const shown = ready ? count : 0
  return (
    <Link href={`/${lang}/cart`} className="cart-button" aria-label={shown ? labelWithCount.replace('{n}', shown) : label}
      onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && openCart()) e.preventDefault() }}>
      {label} <span className={shown ? 'cart-count full' : 'cart-count'}>{shown > 99 ? '99+' : shown}</span>
    </Link>
  )
}

export function LangSwitch({ to, text, label }) {
  const pathname = usePathname()
  const href = localizedPath(pathname, to)
  // A full page load, so the page turns to the other direction cleanly;
  // the choice is remembered for the next visit.
  function remember(e) {
    document.cookie = `${LOCALE_COOKIE}=${to}; path=/; max-age=31536000; samesite=lax`
    e.currentTarget.href = href + window.location.search
  }
  return <a href={href} hrefLang={to} lang={to} className="lang-switch" onClick={remember} aria-label={label}>{text}</a>
}

export function Menu({ dict, home, collections, more, language }) {
  const panel = useRef(null)
  const pathname = usePathname()
  const close = () => panel.current.close()
  useEffect(() => { close() }, [pathname])
  return (
    <>
      <button type="button" className="icon-button" aria-label={dict.openMenu} aria-haspopup="dialog" aria-controls="menu" onClick={() => panel.current.showModal()}>
        <MenuIcon />
      </button>
      <dialog id="menu" ref={panel} className="drawer menu" aria-label={dict.menu}
        onClick={(e) => { if (e.target === panel.current) close() }}>
        <nav className="drawer-content">
          <button type="button" className="icon-button menu-close" aria-label={dict.closeMenu} onClick={close}><CloseIcon /></button>
          <div className="menu-main">
            <Link href={home} onClick={close}>{dict.home}</Link>
            <details open>
              <summary>{dict.collections}<PlusIcon width={16} height={16} /></summary>
              <ul>{collections.map((c) => <li key={c.href}><Link href={c.href} onClick={close}>{c.label}</Link></li>)}</ul>
            </details>
          </div>
          <ul className="menu-more">
            {more.map((l) => <li key={l.href}><Link href={l.href} onClick={close}>{l.label}</Link></li>)}
          </ul>
          <LangSwitch {...language} />
        </nav>
      </dialog>
    </>
  )
}
