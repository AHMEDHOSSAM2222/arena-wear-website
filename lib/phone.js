// An Egyptian mobile number, however it was typed: "+20 100 123 4567",
// "0100-123-4567", "201001234567" -> "01001234567". Null when it isn't one.
export function normalizePhone(value) {
  // Arabic-Indic digits (typed on an Arabic keyboard) count as digits.
  const western = String(value ?? '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  let digits = western.replace(/\D/g, '')
  if (digits.startsWith('0020')) digits = digits.slice(4)
  else if (digits.startsWith('20') && digits.length === 12) digits = digits.slice(2)
  if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`
  return /^01[0125]\d{8}$/.test(digits) ? digits : null
}
