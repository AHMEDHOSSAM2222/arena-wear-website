import { NextResponse } from 'next/server'
import { LOCALES, LOCALE_COOKIE, pickLocale } from './lib/i18n.js'
import { oldAddress } from './lib/shopify.js'
import { metaConnection, clickMark, CLICK_COOKIE, CLICK_DAYS } from './lib/meta.js'

// Every page lives under its language (/en/..., /ar/...). An address
// without one is sent to the visitor's language: the one they chose
// before, else their browser's (Arabic or English), else English.
// The Shopify store's old addresses go to the same page here (shopify.js).
function publicUrl() {
  try { return process.env.SITE_URL ? new URL(process.env.SITE_URL) : null } catch { return null }
}

// Someone who came from a Facebook or Instagram ad: the ad's mark in the
// link is kept, for the order they may place later (lib/meta.js).
function keepClick(request, response) {
  const fbclid = request.nextUrl.searchParams.get('fbclid')
  const mark = fbclid && metaConnection() && clickMark(fbclid, request.cookies.get(CLICK_COOKIE)?.value)
  if (!mark) return response
  const to = response || NextResponse.next()
  to.cookies.set(CLICK_COOKIE, mark, { maxAge: CLICK_DAYS * 24 * 60 * 60, httpOnly: true, secure: true, sameSite: 'lax', path: '/' })
  return to
}

export function proxy(request) {
  const { pathname, searchParams } = request.nextUrl
  const first = pathname.split('/')[1]
  if (LOCALES.includes(first)) return keepClick(request)
  const to = oldAddress(pathname, searchParams)
  const lang = to.lang || pickLocale({
    cookie: request.cookies.get(LOCALE_COOKIE)?.value,
    acceptLanguage: request.headers.get('accept-language'),
  })
  const url = request.nextUrl.clone()
  url.pathname = `/${lang}${to.path ? `/${to.path}` : ''}`
  url.search = to.query.toString()
  url.hash = to.hash
  // Behind the server's https proxy the request arrives as http: answer
  // with the public address (SITE_URL) so the visitor stays on https.
  const site = publicUrl()
  if (site && site.host === request.headers.get('host')) {
    url.protocol = site.protocol
    url.port = site.port
  }
  return keepClick(request, NextResponse.redirect(url))
}

export const config = {
  // Not for the website's files, the cart API, or the files search engines read.
  matcher: ['/((?!_next|api|favicon.ico|icon.svg|sitemap.xml|robots.txt|.*\\..*).*)'],
}
