import Link from 'next/link'
import { lang as rootLang } from 'next/root-params'
import { getDictionary, hasLocale, DEFAULT_LOCALE } from '@/lib/i18n.js'

// A page that doesn't exist, in the language of the address.
export default async function NotFound() {
  let lang = DEFAULT_LOCALE
  try {
    const value = await rootLang()
    if (hasLocale(value)) lang = value
  } catch { /* not known here: English */ }
  const dict = getDictionary(lang)
  return (
    <div className="container text-page not-found">
      <p className="eyebrow">404</p>
      <h1 className="page-title">{dict.notFound.title}</h1>
      <p className="lead">{dict.notFound.text}</p>
      <Link href={`/${lang}/shop`} className="btn btn-primary">{dict.notFound.back}</Link>
    </div>
  )
}
