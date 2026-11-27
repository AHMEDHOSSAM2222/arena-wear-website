import { LOCALES } from './i18n.js'

// A page's title, description, and its address in each language (so
// Google shows the Arabic page to Arabic readers), plus the preview used
// when a link is shared on WhatsApp or Facebook.
export function pageMeta(lang, path, { title, description, image } = {}) {
  const clean = path ? `/${String(path).replace(/^\/+/, '')}` : ''
  const languages = Object.fromEntries(LOCALES.map((l) => [l, `/${l}${clean}`]))
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: `/${lang}${clean}`, languages: { ...languages, 'x-default': `/en${clean}` } },
    openGraph: {
      type: 'website',
      siteName: 'Arena Wear',
      locale: lang === 'ar' ? 'ar_EG' : 'en_US',
      url: `/${lang}${clean}`,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(image ? { images: [image] } : {}),
    },
  }
}
