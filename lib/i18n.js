import en from './dictionaries/en.js'
import ar from './dictionaries/ar.js'

// The website speaks English and Arabic. Every page lives under its
// language (/en/..., /ar/...), so a link shared on WhatsApp opens in the
// language it was shared in. Arabic pages are right-to-left.

export const LOCALES = ['en', 'ar']
export const DEFAULT_LOCALE = 'en'
export const LOCALE_COOKIE = 'arena-lang'

const DICTIONARIES = { en, ar }

export const hasLocale = (lang) => LOCALES.includes(lang)
export const dirOf = (lang) => (lang === 'ar' ? 'rtl' : 'ltr')
export const otherLocale = (lang) => (lang === 'ar' ? 'en' : 'ar')

export function getDictionary(lang) {
  return DICTIONARIES[hasLocale(lang) ? lang : DEFAULT_LOCALE]
}

// A value written in both languages ({ en, ar }) in the reader's one.
export function pick(value, lang) {
  if (value && typeof value === 'object') return value[lang] ?? value[DEFAULT_LOCALE] ?? ''
  return value ?? ''
}

// Fills {name} placeholders: fill('Only {n} left', { n: 2 }).
export function fill(template, vars = {}) {
  return String(template).replace(/\{(\w+)\}/g, (whole, key) => (vars[key] ?? whole))
}

// The language for someone arriving without one in the address: the one
// they chose before (cookie), else the first their browser asks for that
// the website has, else English.
export function pickLocale({ cookie, acceptLanguage } = {}) {
  if (hasLocale(cookie)) return cookie
  const wanted = String(acceptLanguage || '')
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';')
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
      return { lang: tag.trim().toLowerCase().split('-')[0], q: q ? Number(q.slice(2)) : 1, index }
    })
    .filter((w) => w.lang && w.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
  return wanted.find((w) => hasLocale(w.lang))?.lang ?? DEFAULT_LOCALE
}

// The same page in a language: /en/shop?size=M -> /ar/shop?size=M.
export function localizedPath(pathname, lang) {
  const parts = String(pathname || '/').split('/')
  if (hasLocale(parts[1])) parts[1] = lang
  else parts.splice(1, 0, lang)
  const path = parts.join('/').replace(/\/+$/, '')
  return path || `/${lang}`
}
