// Prices are in Egyptian pounds. Whole pounds show without decimals.
// Digits stay Western (1,450) in both languages, as on Egyptian price tags.
export function formatPrice(amount, lang) {
  const value = Number(amount) || 0
  const digits = Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return lang === 'ar' ? `${digits} ج.م` : `${digits} EGP`
}

// A plain number with Western digits and thousands commas.
export const formatNumber = (n) => (Number(n) || 0).toLocaleString('en-US')
