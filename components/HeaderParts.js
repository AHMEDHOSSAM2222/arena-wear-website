'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCart } from './CartProvider.js'
import { BagIcon, MenuIcon, CloseIcon, PlusIcon } from './Icons.js'
import { LOCALE_COOKIE, localizedPath } from '../lib/i18n.js'

// The parts of the header that react to the visitor: the messages taking
// turns, the header that hides while reading down, the menu, and the cart.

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

// Over the home page's photo the header is clear with white icons; anywhere
// else, and once the page moves, it is white. It comes back on the way up.
export function HeaderShell({ home, children }) {
  const pathname = usePathname()
  const overPhoto = pathname === home
  const [state, setState] = useState('top') // top, hidden, shown
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y < 60) setState('top')
      else if (Math.abs(y - last) > 6) setState(y > last ? 'hidden' : 'shown')
      if (Math.abs(y - last) > 6) last = y
    }
    setState(last < 60 ? 'top' : 'shown')
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])
  return <header className={`site-header ${state}${overPhoto ? ' over-photo' : ''}`}>{children}</header>
}

export function CartButton({ lang, label, labelWithCount }) {
  const { count, ready, openCart } = useCart()
  const shown = ready ? count : 0
  return (
    <Link href={`/${lang}/cart`} className="icon-button cart-button" aria-label={shown ? labelWithCount.replace('{n}', shown) : label}
      onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && openCart()) e.preventDefault() }}>
      <BagIcon />
      {shown > 0 && <span className="cart-count" aria-hidden="true">{shown > 99 ? '99+' : shown}</span>}
    </Link>
  )
}

function LangSwitch({ to, text, label }) {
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
    <div className="header-start">
      <button type="button" className="icon-button" aria-label={dict.openMenu} aria-haspopup="dialog" aria-controls="menu" onClick={() => panel.current.showModal()}>
        <MenuIcon />
      </button>
      <dialog id="menu" ref={panel} className="drawer menu" aria-label={dict.menu}
        onClick={(e) => { if (e.target === panel.current) close() }}>
        <nav className="drawer-content">
          <button type="button" className="icon-button menu-close" aria-label={dict.closeMenu} onClick={close}><CloseIcon /></button>
          <div className="menu-main">
            <Link href={home} onClick={close}>{dict.home}</Link>
            <details>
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
    </div>
  )
}
