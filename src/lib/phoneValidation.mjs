const ALLOWED_PHONE_CHARACTERS = /^[+\d\s().-]+$/

/** Accepts international and national phone notation with 7 to 15 digits. */
export function isValidContactPhone(value) {
  const phone = value.trim()
  if (!phone || !ALLOWED_PHONE_CHARACTERS.test(phone)) return false
  if ((phone.match(/\+/g) ?? []).length > 1 || (phone.includes('+') && !phone.startsWith('+'))) return false
  if ((phone.match(/\(/g) ?? []).length !== (phone.match(/\)/g) ?? []).length) return false
  if (phone.includes('(') && !/^\+?\d[\d\s.-]*\(\d[\d\s.-]*\)[\d\s().-]*\d$/.test(phone)) return false

  const digits = phone.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}
