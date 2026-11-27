// Helpers for the shop's details (which come from source.js).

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

// SITE_HIDDEN=1 keeps the website out of Google (while it is being set up).
export const isHidden = () => ['1', 'true', 'yes'].includes(String(process.env.SITE_HIDDEN || '').toLowerCase())
