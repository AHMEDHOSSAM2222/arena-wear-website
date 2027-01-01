import { getDictionary, pick } from '@/lib/i18n.js'
import { whatsappLink } from '@/lib/site.js'
import { getSite } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'
import { ChatIcon, PhoneIcon, PinIcon, ClockIcon } from '@/components/Icons.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  return pageMeta(lang, 'contact', { title: dict.contact.title, description: dict.contact.intro })
}

export default async function Contact({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const site = getSite()
  const chat = whatsappLink(site)
  return (
    <div className="container text-page">
      <h1 className="page-title">{dict.contact.title}</h1>
      <p className="lead">{dict.contact.intro}</p>
      <div className="contact-grid">
        {chat && (
          <a className="sheet contact-card" href={chat} target="_blank" rel="noopener noreferrer">
            <ChatIcon />
            <span className="contact-label">{dict.contact.whatsApp}</span>
            <span className="contact-value">{dict.contact.chat}</span>
          </a>
        )}
        {site.phone && (
          <a className="sheet contact-card" href={`tel:${site.phone.replace(/\s+/g, '')}`}>
            <PhoneIcon />
            <span className="contact-label">{dict.contact.phone}</span>
            <span className="contact-value" dir="ltr">{site.phone}</span>
          </a>
        )}
        <div className="sheet contact-card">
          <PinIcon />
          <span className="contact-label">{dict.contact.store}</span>
          <span className="contact-value">{pick(site.store.name, lang)}</span>
          <span className="hint">{pick(site.store.address, lang)}</span>
        </div>
        <div className="sheet contact-card">
          <ClockIcon />
          <span className="contact-label">{dict.contact.hours}</span>
          <span className="contact-value">{pick(site.hours, lang)}</span>
        </div>
      </div>
    </div>
  )
}
