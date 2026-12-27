// Sprawdzenie formularza „Zapytaj o ofertę" przed wysłaniem: wystarczy telefon ALBO e-mail.
// Błędy są przypisane do pól; kolejność kluczy w OFFER_INQUIRY_FIELDS wyznacza, które pole dostaje fokus.

export const OFFER_INQUIRY_FIELDS = ['phone', 'email'] as const
export type OfferInquiryField = (typeof OFFER_INQUIRY_FIELDS)[number]
export type OfferInquiryErrors = Partial<Record<OfferInquiryField, string>>

const MISSING_CONTACT = 'Podaj telefon lub e-mail.'

const digits = (v: string) => v.replace(/\D/g, '').length

export function validateOfferInquiry(form: { phone: string; email: string }): OfferInquiryErrors {
  const phone = form.phone.trim()
  const email = form.email.trim()
  if (!phone && !email) return { phone: MISSING_CONTACT }
  const errors: OfferInquiryErrors = {}
  // 9 cyfr to polski numer, 15 to najdłuższy numer międzynarodowy.
  if (phone && digits(phone) < 9) errors.phone = 'Sprawdź numer telefonu (co najmniej 9 cyfr).'
  if (digits(phone) > 15) errors.phone = 'Sprawdź numer telefonu (9–15 cyfr).'
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Sprawdź adres e-mail.'
  return errors
}

// Edycja pola gasi tylko jego błąd. Wyjątek: „podaj telefon lub e-mail" dotyczy obu pól, więc gasi go edycja dowolnego z nich.
export function clearFieldError(errors: OfferInquiryErrors, field: OfferInquiryField): OfferInquiryErrors {
  if (errors.phone === MISSING_CONTACT) return {}
  const { [field]: _cleared, ...rest } = errors
  return rest
}

export function firstInvalidField(errors: OfferInquiryErrors): OfferInquiryField | null {
  return OFFER_INQUIRY_FIELDS.find(f => errors[f]) ?? null
}
