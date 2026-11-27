import { NextResponse } from 'next/server'
import { LOCALES, LOCALE_COOKIE, pickLocale } from './lib/i18n.js'

// Every page lives under its language (/en/..., /ar/...). An address
// without one is sent to the visitor's language: the one they chose
// before, else their browser's (Arabic or English), else English.
export function proxy(request) {
  const { pathname } = request.nextUrl
  const first = pathname.split('/')[1]
  if (LOCALES.includes(first)) return undefined
  const lang = pickLocale({
    cookie: request.cookies.get(LOCALE_COOKIE)?.value,
    acceptLanguage: request.headers.get('accept-language'),
  })
  const url = request.nextUrl.clone()
  url.pathname = `/${lang}${pathname === '/' ? '' : pathname}`
  return NextResponse.redirect(url)
}

export const config = {
  // Not for the website's files, the cart API, or the files search engines read.
  matcher: ['/((?!_next|api|favicon.ico|icon.svg|sitemap.xml|robots.txt|.*\\..*).*)'],
}
