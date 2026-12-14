/**
 * The lightweight contact flow reveals the phone field only after consent.
 * @param {boolean} lightContact
 * @param {boolean} consent
 */
export function shouldValidateContactPhone(lightContact, consent) {
  return !lightContact || consent
}
