// Sprawdzenie formularza „Zapytaj o ofertę" przed wysłaniem: wystarczy telefon ALBO e-mail.
// Błędy są przypisane do pól; kolejność kluczy w OFFER_INQUIRY_FIELDS wyznacza, które pole dostaje fokus.

export const OFFER_INQUIRY_FIELDS = ['phone', 'email'] as const
export type OfferInquiryField = (typeof OFFER_INQUIRY_FIELDS)[number]
export type OfferInquiryErrors = Partial<Record<OfferInquiryField, string>>

const digits = (v: string) => v.replace(/\D/g, '').length

export function validateOfferInquiry(form: { phone: string; email: string }): OfferInquiryErrors {
  const phone = form.phone.trim()
  const email = form.email.trim()
  if (!phone && !email) return { phone: 'Podaj telefon lub e-mail.' }
  const errors: OfferInquiryErrors = {}
  // 9 cyfr to polski numer, 15 to najdłuższy numer międzynarodowy.
  if (phone && (digits(phone) < 9 || digits(phone) > 15)) errors.phone = 'Sprawdź numer telefonu (co najmniej 9 cyfr).'
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Sprawdź adres e-mail.'
  return errors
}

export function firstInvalidField(errors: OfferInquiryErrors): OfferInquiryField | null {
  return OFFER_INQUIRY_FIELDS.find(f => errors[f]) ?? null
}
