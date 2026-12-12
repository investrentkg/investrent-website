const TRAILING_TITLE_SEPARATORS = /[\s,;:+&/|-]+$/u

/** Remove dangling punctuation separators from an offer title. */
export function cleanOfferTitle(title: string): string {
  return title.replace(TRAILING_TITLE_SEPARATORS, '').trimEnd()
}
