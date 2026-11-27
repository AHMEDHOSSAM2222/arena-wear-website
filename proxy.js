import { NextResponse } from 'next/server'
import { LOCALES, LOCALE_COOKIE, pickLocale } from './lib/i18n.js'

// Every page lives under its language (/en/..., /ar/...). An address
// without one is sent to the visitor's language: the one they chose
// before, else their browser's (Arabic or English), else English.
function publicUrl() {
  try { return process.env.SITE_URL ? new URL(process.env.SITE_URL) : null } catch { return null }
}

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
  // Behind the server's https proxy the request arrives as http: answer
  // with the public address (SITE_URL) so the visitor stays on https.
  const site = publicUrl()
  if (site && site.host === request.headers.get('host')) {
    url.protocol = site.protocol
    url.port = site.port
  }
  return NextResponse.redirect(url)
}

export const config = {
  // Not for the website's files, the cart API, or the files search engines read.
  matcher: ['/((?!_next|api|favicon.ico|icon.svg|sitemap.xml|robots.txt|.*\\..*).*)'],
}
