// Prices are in Egyptian pounds: "LE 1,450.00", as the shop writes them
// in English; in Arabic whole pounds show without decimals.
// Digits stay Western (1,450) in both languages, as on Egyptian price tags.
export function formatPrice(amount, lang) {
  const value = Number(amount) || 0
  const exact = value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (lang !== 'ar') return `LE ${exact}`
  return `${Number.isInteger(value) ? value.toLocaleString('en-US') : exact} ج.م`
}

// A plain number with Western digits and thousands commas.
export const formatNumber = (n) => (Number(n) || 0).toLocaleString('en-US')
