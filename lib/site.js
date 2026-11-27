import sampleSite from '../data/sample-site.js'

// The shop's details and texts. A sample for now; from phase 2 they come
// from the Arena system.
export function getSite() {
  return sampleSite
}

// A WhatsApp chat link with a message ready to send, or null when there
// is no WhatsApp number.
export function whatsappLink(site, text) {
  const number = String(site.whatsapp || '').replace(/\D/g, '')
  if (!number) return null
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

// The website's public address (SITE_URL), for links shared outside it.
export function siteUrl() {
  return String(process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '')
}
