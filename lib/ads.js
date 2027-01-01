// Which ad a customer came from. An ad's link says it is one
// (utm_medium=paid) and its campaign's number (utm_campaign). The website
// keeps that for a week, in a cookie only the server reads, and sends it to
// Arena with the order they place: Finance → Ads counts what each campaign
// brought. No outside service is told.

export const AD_COOKIE = 'arena-ad'
export const AD_DAYS = 7
const PAID = /^(paid.*|cpc|ppc|cpm|cpv|ads?)$/i
const clean = (v, max) => String(v ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, max)

// The ad in a link: { campaign, source }, or null when it isn't an ad's.
// Google and TikTok mark an ad's link themselves (gclid, ttclid). Meta's own
// mark (fbclid) is on every link opened from Facebook, so it says nothing.
export function adIn(params) {
  const byMark = params.has('gclid') ? 'google' : params.has('ttclid') ? 'tiktok' : null
  if (!PAID.test(clean(params.get('utm_medium'), 40)) && !byMark) return null
  const campaign = clean(params.get('utm_campaign'), 120)
  return {
    // "{{campaign.id}}": an ad whose link was never filled in.
    campaign: campaign && !campaign.includes('{{') ? campaign : null,
    source: clean(params.get('utm_source'), 60) || byMark,
  }
}

// The cookie: when the ad was tapped, where, and the campaign.
export const adCookie = (ad, now = Date.now()) => new URLSearchParams({ at: String(now), s: ad.source || '', c: ad.campaign || '' }).toString()

// The ad the sender of this request tapped in the last week, or null.
export function adOf(request, now = Date.now()) {
  const kept = new URLSearchParams(request.cookies.get(AD_COOKIE)?.value || '')
  const at = Number(kept.get('at'))
  if (!Number.isInteger(at) || at <= 0 || at > now + 60000 || now - at > AD_DAYS * 24 * 60 * 60 * 1000) return null
  return { at: new Date(at).toISOString(), campaign: clean(kept.get('c'), 120) || null, source: clean(kept.get('s'), 60) || null }
}
