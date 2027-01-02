// Uruchom: node --test src/lib/attribution.test.mjs   (Node >= 22.6, natywne strip-types)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import {
  ATTRIBUTION_STORAGE_KEY, captureAttribution, captureLeadChannel, classifyLeadChannel, getAttribution, mergeAttribution,
  normalizeAttributionValue, normalizeLandingPage, normalizeUtmContent, parseAttribution, readStoredAttribution, withAttribution, registerMarketingConsentCheck, utmForLead,
  clearLeadChannel, getLeadChannel, readStoredLeadChannel, rememberLeadChannel, UTM_SOURCE_CHANNEL, LEAD_CHANNELS,
  registerChannelConsentCheck, clearStoredAttribution, gateChannel, writeAttrStore,
} from './attribution.ts'
import { CHANNEL_CONSENT_FROM, channelConsentOk } from './consent.ts'
import { UTM_SLOWNIK } from './utmSlownik.ts'
import { attributionAllowed, adsAllowed, makeConsent } from './consent.ts'
import { postLead } from './leadSubmit.ts'
import { buildLeadRequest, buildPayload } from './valuation.ts'

function memStorage(initial = {}) {
  const m = new Map(Object.entries(initial))
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)) }, _m: m }
}
const brokenStorage = {
  getItem() { throw new Error('SecurityError') },
  setItem() { throw new Error('QuotaExceeded') },
}

test('normalizacja: male litery, trim, biala lista, max 64', () => {
  assert.equal(normalizeAttributionValue('  Facebook '), 'facebook')
  assert.equal(normalizeAttributionValue('wycena_ai.kolobrzeg-09'), 'wycena_ai.kolobrzeg-09')
  assert.equal(normalizeAttributionValue('a'.repeat(100)), 'a'.repeat(64))
  assert.equal(normalizeAttributionValue('zle znaki'), null)
  assert.equal(normalizeAttributionValue('http://x.pl'), null)
  assert.equal(normalizeAttributionValue('<b>x</b>'), null)
  assert.equal(normalizeAttributionValue('żółw'), null)
  assert.equal(normalizeAttributionValue(''), null)
  assert.equal(normalizeAttributionValue(123), null)
})

test('kanał leada: utm_source i host referrera mapują do zamkniętej listy, asystenci przed Google', () => {
  assert.equal(classifyLeadChannel('?utm_source=google', 'https://facebook.com/ads'), 'google')
  assert.equal(classifyLeadChannel('?utm_source=bing', ''), 'bing')
  assert.equal(classifyLeadChannel('', 'https://gemini.google.com/app'), 'asystent-ai')
  assert.equal(classifyLeadChannel('', 'https://www.google.pl/search?q=x'), 'google')
  assert.equal(classifyLeadChannel('', 'https://www.google.com.au/search?q=x'), 'google')
  assert.equal(classifyLeadChannel('', 'https://www.bing.com/search?q=x'), 'bing')
  assert.equal(classifyLeadChannel('', 'https://m.facebook.com/'), 'facebook')
  assert.equal(classifyLeadChannel('', 'https://www.instagram.com/'), 'instagram')
  assert.equal(classifyLeadChannel('', ''), 'bezposrednio')
  assert.equal(classifyLeadChannel('', 'https://google.com.evil.example/'), 'inne')
  assert.equal(classifyLeadChannel('?utm_source=unlisted-value', 'https://google.com'), 'inne')
})

test('parsowanie: cztery pola utm, nieznane parametry ignorowane, zle wartosci odrzucane', () => {
  const a = parseAttribution('?utm_source=Facebook&utm_medium=paid&utm_campaign=c_1&utm_content=ad-7&utm_term=x&foo=bar')
  assert.deepEqual(a, { utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'c_1', utm_content: 'ad-7' })
  assert.deepEqual(parseAttribution('?utm_source=ok&utm_campaign=ze znaki'), { utm_source: 'ok' })
  assert.equal(parseAttribution('?utm_campaign=a+b'), null)
  assert.equal(parseAttribution(''), null)
  assert.equal(parseAttribution('?foo=1'), null)
})

test('K-151 utm_content: nazwa reklamy Meta ze spacjami jest normalizowana, nie odrzucana', () => {
  assert.equal(normalizeUtmContent('Wycena kalkulator R3 lokalne biuro'), 'wycena_kalkulator_r3_lokalne_biuro')
  assert.equal(normalizeUtmContent('A%20B+C'), 'a_b_c')
  assert.equal(normalizeUtmContent('Wycena%20kalkulator%20R3'), 'wycena_kalkulator_r3')
  assert.equal(normalizeUtmContent('Wycena%20kalkulator'), 'wycena_kalkulator') // wartosc po URLSearchParams.get z podwojnie zakodowanego URL (%2520)
  assert.deepEqual(parseAttribution('?utm_content=Wycena%2520kalkulator'), { utm_content: 'wycena_kalkulator' })
  assert.equal(normalizeUtmContent('Żółta  łódź – Ćma'), null) // "–" (pauza) jest spoza listy po normalizacji => odrzucone w calosci
  assert.equal(normalizeUtmContent('Żółta   łódź   Ćma'), 'zolta_lodz_cma')
  assert.equal(normalizeUtmContent('a   b\t\nc'), 'a_b_c')
  assert.equal(normalizeUtmContent('  x__y  '), 'x_y')
  assert.equal(normalizeUtmContent('ad-7'), 'ad-7')
  assert.equal(normalizeUtmContent('%E0%A4%A'), null) // zle kodowanie (decode rzuca) -> wartosc surowa nie przechodzi bialej listy
  assert.equal(normalizeUtmContent('a'.repeat(100)), 'a'.repeat(64))
})

test('K-151 utm_content: znak spoza listy po normalizacji nadal odrzuca wartosc; pusta/null bez zmian', () => {
  assert.equal(normalizeUtmContent('<x>'), null)
  assert.equal(normalizeUtmContent('http://x.pl'), null)
  assert.equal(normalizeUtmContent('<b>x</b>'), null)
  assert.equal(normalizeUtmContent(''), null)
  assert.equal(normalizeUtmContent('   '), null)
  assert.equal(normalizeUtmContent(null), null)
  assert.equal(normalizeUtmContent(undefined), null)
  assert.equal(normalizeUtmContent(123), null)
})

test('K-151 utm_content: przypadki graniczne (same separatory, %00/%0A, bardzo dlugie wejscie)', () => {
  assert.equal(normalizeUtmContent('+++'), null)
  assert.equal(normalizeUtmContent('%20%20'), null)
  assert.equal(normalizeUtmContent('a%00b'), null)
  assert.equal(normalizeUtmContent('%0Aabc%0A'), 'abc')
  assert.equal(normalizeUtmContent('a'.repeat(200)), 'a'.repeat(64))
  assert.equal(normalizeUtmContent('a '.repeat(500)), 'a_'.repeat(32))
  assert.equal(normalizeUtmContent('İ'), null)
})

test('K-151 parseAttribution/readStoredAttribution: normalizacja tylko utm_content, reszta pol bez zmian', () => {
  const a = parseAttribution('?utm_source=facebook&utm_medium=paid&utm_campaign=wycena_kalkulator_11_2026&utm_content=Wycena%20kalkulator%20R3%20lokalne%20biuro')
  assert.deepEqual(a, { utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'wycena_kalkulator_11_2026', utm_content: 'wycena_kalkulator_r3_lokalne_biuro' })
  // plus w innych polach nadal odrzuca pole (jak dotad)
  assert.deepEqual(parseAttribution('?utm_source=ok&utm_campaign=a+b&utm_content=a+b'), { utm_source: 'ok', utm_content: 'a_b' })
  // wartosc w storage (reka zmieniona) przechodzi te sama normalizacje, zapis juz poprawny pozostaje bez zmian
  const st = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'meta', utm_content: 'Wycena kalkulator R3' }) })
  assert.deepEqual(readStoredAttribution(st), { utm_source: 'meta', utm_content: 'wycena_kalkulator_r3' })
  const ok = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_content: 'wycena_kalkulator_r3' }) })
  assert.deepEqual(readStoredAttribution(ok), { utm_content: 'wycena_kalkulator_r3' })
})

test('fbclid: tylko flaga, nigdy wartosc', () => {
  const a = parseAttribution('?utm_source=facebook&fbclid=IwAR0SECRETVALUE')
  assert.deepEqual(a, { utm_source: 'facebook', fbclid_present: true })
  assert.ok(!JSON.stringify(a).includes('SECRET'))
  assert.deepEqual(parseAttribution('?fbclid=abc'), { fbclid_present: true })
  assert.equal(parseAttribution('?fbclid='), null)
})

test('pierwszenstwo: pierwsze dotkniecie wygrywa, rozne niepuste utm nadpisuja', () => {
  const s = memStorage()
  assert.deepEqual(captureAttribution('?utm_source=facebook&utm_campaign=a', s), { utm_source: 'facebook', utm_campaign: 'a' })
  // wejscie bez parametrow nie zmienia
  assert.deepEqual(captureAttribution('', s), { utm_source: 'facebook', utm_campaign: 'a' })
  assert.deepEqual(captureAttribution('?foo=1', s), { utm_source: 'facebook', utm_campaign: 'a' })
  // te same utm - bez zmian
  assert.deepEqual(captureAttribution('?utm_source=facebook&utm_campaign=a', s), { utm_source: 'facebook', utm_campaign: 'a' })
  // rozne niepuste utm - nadpisanie
  assert.deepEqual(captureAttribution('?utm_source=google&utm_campaign=b', s), { utm_source: 'google', utm_campaign: 'b' })
  assert.deepEqual(getAttribution(s), { utm_source: 'google', utm_campaign: 'b' })
})

test('sam fbclid nie nadpisuje utm, tylko ustawia flage', () => {
  assert.deepEqual(
    mergeAttribution({ utm_source: 'facebook' }, { fbclid_present: true }),
    { utm_source: 'facebook', fbclid_present: true },
  )
  assert.deepEqual(mergeAttribution(null, { fbclid_present: true }), { fbclid_present: true })
  assert.equal(mergeAttribution(null, null), null)
})

test('brak storage / storage rzuca wyjatki: nic nie wybucha', () => {
  assert.doesNotThrow(() => captureAttribution('?utm_source=facebook', brokenStorage))
  assert.deepEqual(captureAttribution('?utm_source=facebook', brokenStorage), { utm_source: 'facebook' })
  assert.equal(readStoredAttribution(brokenStorage), null)
  assert.equal(getAttribution(brokenStorage), null)
  assert.equal(captureAttribution('?utm_source=facebook', null)?.utm_source, 'facebook')
  assert.equal(getAttribution(null), null)
  // w node nie ma window -> domyslny storage = null, bez wyjatku
  assert.equal(getAttribution(), null)
})

test('odczyt ze storage ponownie waliduje (reczna podmiana)', () => {
  const s = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'http://zly', utm_medium: 'PAID', fbclid_present: 'tak', x: 1 }) })
  assert.deepEqual(readStoredAttribution(s), { utm_medium: 'paid' })
  assert.equal(readStoredAttribution(memStorage({ [ATTRIBUTION_STORAGE_KEY]: '{zepsuty json' })), null)
})

test('withAttribution: dokleja tylko niepuste, bez zmiany ciala gdy brak', () => {
  const body = { phone: 'x', source: 'hero_sell' }
  assert.equal(withAttribution(body, null), body)
  assert.equal(withAttribution(body, {}), body)
  assert.deepEqual(withAttribution(body, { utm_source: 'facebook' }), { ...body, attribution: { utm_source: 'facebook' } })
  const own = { ...body, attribution: { utm_source: 'a' } }
  assert.equal(withAttribution(own, { utm_source: 'b' }), own)
})

const values = { property_type: 'mieszkanie', city: 'Kołobrzeg', district: '', area_m2: '50', rooms: '2', floor: '', condition: '' }

test('cialo zadania wyceny zawiera attribution tylko gdy istnieje', () => {
  const attr = { utm_source: 'facebook', utm_medium: 'test', utm_campaign: 'c', fbclid_present: true }
  assert.deepEqual(buildPayload(values, '', null, attr).attribution, attr)
  assert.ok(!('attribution' in buildPayload(values, '', null, null)))
  assert.ok(!('attribution' in buildPayload(values, '', null, {})))
  assert.ok(!('attribution' in buildPayload(values)))
})

test('cialo leada z kalkulatora zawiera attribution tylko gdy istnieje', () => {
  const base = { name: 'A', phone: '600000000', values, outcome: null, utm: '' }
  const attr = { utm_source: 'facebook', utm_medium: 'test' }
  assert.deepEqual(buildLeadRequest({ ...base, attribution: attr }).attribution, attr)
  assert.ok(!('attribution' in buildLeadRequest(base)))
  assert.ok(!('attribution' in buildLeadRequest({ ...base, attribution: null })))
})

test('end-to-end na poziomie wysylki: JSON body zadania ma attribution', async () => {
  let sent = null
  const fetchImpl = async (_u, init) => { sent = JSON.parse(init.body); return new Response('{"ok":true}', { status: 200 }) }
  const s = memStorage()
  captureAttribution('?utm_source=Facebook&utm_medium=test&fbclid=zzz', s)
  await postLead('http://x', withAttribution({ phone: '1', source: 'wycena_modal' }, getAttribution(s)), { fetchImpl })
  assert.deepEqual(sent.attribution, { utm_source: 'facebook', utm_medium: 'test', fbclid_present: true })
  await postLead('http://x', withAttribution({ phone: '1' }, getAttribution(memStorage())), { fetchImpl })
  assert.deepEqual(sent, { phone: '1' })
})

test('zgoda marketingowa: bez zarejestrowanej bramki i bez zgody nic sie nie zapisuje ani nie odczytuje (sciezka domyslna)', () => {
  const ss = memStorage()
  globalThis.window = { sessionStorage: ss }
  try {
    registerMarketingConsentCheck(null)
    assert.equal(captureAttribution('?utm_source=facebook'), null)
    assert.equal(ss._m.size, 0)
    registerMarketingConsentCheck(() => false)
    assert.equal(captureAttribution('?utm_source=facebook&utm_campaign=x'), null)
    assert.equal(ss._m.size, 0, 'bez zgody marketingowej nic w sessionStorage')
    assert.equal(getAttribution(), null)
    assert.deepEqual(withAttribution({ a: 1 }), { a: 1 })
    registerMarketingConsentCheck(() => { throw new Error('boom') })
    assert.equal(captureAttribution('?utm_source=facebook'), null)
    assert.equal(ss._m.size, 0)
  } finally { registerMarketingConsentCheck(null); delete globalThis.window }
})

test('zgoda marketingowa: ze zgoda zapis i dolaczanie dzialaja; po wycofaniu (klucz skasowany + bramka false) nic nie jest wysylane', () => {
  const ss = memStorage()
  globalThis.window = { sessionStorage: ss }
  try {
    let ok = true
    registerMarketingConsentCheck(() => ok)
    assert.deepEqual(captureAttribution('?utm_source=Facebook&utm_campaign=Wycena'), { utm_source: 'facebook', utm_campaign: 'wycena' })
    assert.ok(ss._m.has(ATTRIBUTION_STORAGE_KEY))
    assert.deepEqual(getAttribution(), { utm_source: 'facebook', utm_campaign: 'wycena' })
    assert.deepEqual(withAttribution({ a: 1 }), { a: 1, attribution: { utm_source: 'facebook', utm_campaign: 'wycena' } })
    ok = false // wycofanie zgody w innej karcie: klucz tej karty moze jeszcze istniec, ale nic nie jest odczytywane ani wysylane
    assert.equal(getAttribution(), null)
    assert.deepEqual(withAttribution({ a: 1 }), { a: 1 })
  } finally { registerMarketingConsentCheck(null); delete globalThis.window }
})
test('rozłączność zgód: UTM zależy WYŁĄCZNIE od attribution (nie od ads); wycofanie attribution = brak odczytu', () => {
  const ss = memStorage()
  globalThis.window = { sessionStorage: ss }
  try {
    let st = { v: 3, analytics: false, attribution: false, ads: true, ts: 1 } // tylko Pixel (po wdrożeniu), bez Marketingowych
    registerMarketingConsentCheck(() => attributionAllowed(st))
    assert.equal(captureAttribution('?utm_source=facebook'), null)
    assert.equal(ss._m.size, 0, 'zgoda ads bez attribution nie pozwala zapisać UTM')
    st = { v: 3, analytics: false, attribution: true, ads: false, ts: 1 } // tylko UTM, bez Pixel
    assert.equal(adsAllowed(st), false)
    assert.deepEqual(captureAttribution('?utm_source=facebook'), { utm_source: 'facebook' })
    assert.ok(getAttribution())
    st = makeConsent({ analytics: true, attribution: false, ads: false }, 1) // wycofanie Marketingowych
    assert.equal(getAttribution(), null)
    st = makeConsent({ analytics: false, attribution: false, ads: false }, 1) // domyślnie oba wyłączone
    assert.equal(captureAttribution('?utm_source=x'), null)
  } finally { registerMarketingConsentCheck(null); delete globalThis.window }
})

test('landing_page: sciezka od "/", [a-z0-9/_.-], bez "//", max 80; niepoprawna jest pomijana', () => {
  assert.equal(normalizeLandingPage('/Kontakt'), '/kontakt')
  assert.equal(normalizeLandingPage('/oferty/mieszkania-1.2'), '/oferty/mieszkania-1.2')
  assert.equal(normalizeLandingPage('/'), '/')
  assert.equal(normalizeLandingPage('kontakt'), null)
  assert.equal(normalizeLandingPage('//evil.pl'), null)
  assert.equal(normalizeLandingPage('/a?b=1'), null)
  assert.equal(normalizeLandingPage('/a#b'), null)
  assert.equal(normalizeLandingPage('/sprzeda%C5%BC'), null)
  assert.equal(normalizeLandingPage('https://www.investrent.com.pl/x'), null)
  assert.equal(normalizeLandingPage('/' + 'a'.repeat(200)).length, 80)
})

test('landing_page: sam organiczny wchodzi (bez utm), pierwsza strona w sesji zostaje', () => {
  const st = memStorage()
  assert.deepEqual(captureAttribution('', st, '/sprzedaz'), { landing_page: '/sprzedaz' })
  assert.deepEqual(captureAttribution('', st, '/kontakt'), { landing_page: '/sprzedaz' })
  assert.deepEqual(captureAttribution('?fbclid=1', st, '/kontakt'), { landing_page: '/sprzedaz', fbclid_present: true })
  assert.deepEqual(captureAttribution('?utm_source=facebook', st, '/wycena'), { utm_source: 'facebook', landing_page: '/wycena' })
})

test('landing_page: bez pathname zachowanie jak dotad; zapis z storage przechodzi walidacje', () => {
  assert.equal(captureAttribution('', memStorage(), undefined), null)
  const bad = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'x', landing_page: 'http://zle.pl' }) })
  assert.deepEqual(readStoredAttribution(bad), { utm_source: 'x' })
  const p = withAttribution({ a: 1 }, { landing_page: '/kontakt' })
  assert.deepEqual(p, { a: 1, attribution: { landing_page: '/kontakt' } })
})

test('gclid: tylko flaga, nigdy wartosc; zachowuje sie jak fbclid', () => {
  assert.deepEqual(parseAttribution('?utm_source=google&gclid=SECRETGCLID'), { utm_source: 'google', gclid_present: true })
  assert.deepEqual(parseAttribution('?gclid=abc'), { gclid_present: true })
  assert.equal(parseAttribution('?gclid='), null)
  assert.deepEqual(mergeAttribution({ utm_source: 'google' }, { gclid_present: true }), { utm_source: 'google', gclid_present: true })
  assert.ok(!JSON.stringify(parseAttribution('?gclid=SECRETGCLID')).includes('SECRETGCLID'))
})

test('gbraid/wbraid: w URL tylko flaga gclid_present, bez wartosci', () => {
  assert.deepEqual(parseAttribution('?gbraid=SECRETBRAID'), { gclid_present: true })
  assert.deepEqual(parseAttribution('?wbraid=SECRETBRAID'), { gclid_present: true })
  assert.ok(!JSON.stringify(parseAttribution('?gbraid=SECRETBRAID')).includes('SECRETBRAID'))
})

test('pierwsze przypisanie kanału pozostaje w pamięci strony bez Web Storage (za zgodą Marketingowe)', () => {
  registerMarketingConsentCheck(() => true); registerChannelConsentCheck(() => true)
  try {
    assert.equal(captureLeadChannel('', 'https://chatgpt.com/'), 'asystent-ai')
    assert.equal(captureLeadChannel('', 'https://google.com/'), 'asystent-ai')
    assert.equal(withAttribution({ source: 'contact_form' }).attribution.channel, 'asystent-ai')
    assert.deepEqual(withAttribution({ source: 'contact_form', attribution: null }).attribution, { channel: 'asystent-ai' })
  } finally { registerMarketingConsentCheck(null) }
})

test('bez zgody Marketingowe brak attribution i kanału (także gdy kanał jest już w pamięci strony)', () => {
  // pamięć strony ma już kanał z poprzedniego testu; bez zgody nie może wyjść w żadnej formie
  registerMarketingConsentCheck(() => false)
  try {
    assert.equal('attribution' in withAttribution({ source: 'contact_form' }), false)
    assert.deepEqual(withAttribution({ source: 'contact_form' }), { source: 'contact_form' })
    assert.deepEqual(withAttribution({ source: 'contact_form', attribution: null }), { source: 'contact_form', attribution: null })
  } finally { registerMarketingConsentCheck(null) }
  // brak zarejestrowanej bramki = odmowa
  assert.deepEqual(withAttribution({ source: 'contact_form' }), { source: 'contact_form' })
})

test('własna domena nie ustawia kanału: referrer investrent.com.pl i utm_source z własnej domeny dają null', () => {
  assert.equal(classifyLeadChannel('', 'https://www.investrent.com.pl/oferty'), null)
  assert.equal(classifyLeadChannel('', 'https://investrent.com.pl/'), null)
  assert.equal(classifyLeadChannel('?utm_source=www.investrent.com.pl', ''), null)
  // obca domena z podobną końcówką to nie nasza domena
  assert.equal(classifyLeadChannel('', 'https://investrent.com.pl.evil.example/'), 'inne')
  assert.equal(classifyLeadChannel('', 'https://notinvestrent.com.pl/'), 'inne')
})

test('błędny referrer nie przerywa klasyfikacji (inne), a pusty daje bezposrednio', () => {
  assert.equal(classifyLeadChannel('', 'to nie jest adres'), 'inne')
  assert.equal(classifyLeadChannel('?utm_source=%E0%A4%A', ''), 'inne')
  assert.equal(classifyLeadChannel('', ''), 'bezposrednio')
})

test('payload z już ustawionym kanałem: bez zgody Marketingowe kanał jest usuwany, reszta pól bez zmian; za zgodą zostaje', () => {
  const withChannel = () => ({ source: 'contact_form', attribution: { utm_source: 'facebook', channel: 'facebook' } })
  const onlyChannel = () => ({ source: 'contact_form', attribution: { channel: 'google' } })
  // zgoda cofnięta
  registerMarketingConsentCheck(() => false)
  try {
    assert.deepEqual(withAttribution(withChannel()), { source: 'contact_form', attribution: { utm_source: 'facebook' } })
    assert.deepEqual(withAttribution(onlyChannel()), { source: 'contact_form', attribution: null })
    // payload bez kanału lub bez attribution zostaje bez zmian
    assert.deepEqual(withAttribution({ source: 'x', attribution: { utm_source: 'a' } }), { source: 'x', attribution: { utm_source: 'a' } })
    assert.deepEqual(withAttribution({ source: 'x', attribution: null }), { source: 'x', attribution: null })
  } finally { registerMarketingConsentCheck(null) }
  // brak zarejestrowanej bramki = odmowa
  assert.deepEqual(withAttribution(withChannel()), { source: 'contact_form', attribution: { utm_source: 'facebook' } })
  // zgoda udzielona: kanał z payloadu zostaje
  registerMarketingConsentCheck(() => true); registerChannelConsentCheck(() => true)
  try {
    const out = withAttribution(withChannel())
    assert.equal(out.attribution.utm_source, 'facebook')
    assert.ok(out.attribution.channel)
  } finally { registerMarketingConsentCheck(null) }
})

test('utmForLead: utm z adresu do leada tylko za zgodą Marketingowe (cofnięta, brak bramki, udzielona)', () => {
  const read = (s) => (s.includes('utm_source') ? 'utm_source=meta utm_campaign=wycena' : '')
  const q = '?utm_source=meta&utm_campaign=wycena'
  registerMarketingConsentCheck(() => false)
  try { assert.equal(utmForLead(q, read), '') } finally { registerMarketingConsentCheck(null) }
  assert.equal(utmForLead(q, read), '')
  registerMarketingConsentCheck(() => true); registerChannelConsentCheck(() => true)
  try {
    assert.equal(utmForLead(q, read), 'utm_source=meta utm_campaign=wycena')
    assert.equal(utmForLead('', read), '')
  } finally { registerMarketingConsentCheck(null) }
})

// Test źródła: utm w formularzach kalkulatora wyceny pochodzi wyłącznie z utmForLead (zgoda Marketingowe); nikt nie wraca do surowego readUtm.
test('wycena: utm do leada tylko przez utmForLead, bez bezpośredniego readUtm(window.location.search)', () => {
  const dir = new URL('../app/(pl)/wycena/', import.meta.url)
  const walk = (u) => readdirSync(u, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(new URL(e.name + '/', u)) : /\.(ts|tsx)$/.test(e.name) ? [new URL(e.name, u)] : [])
  const files = walk(dir)
  assert.ok(files.length > 0)
  for (const f of files) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /readUtm\(\s*window\.location\.search\s*\)/, f.pathname)
  }
  for (const name of ['WycenaClient.tsx', 'PhoneBlock.tsx', 'AnalizaForm.tsx']) {
    const src = readFileSync(new URL(name, dir), 'utf8')
    assert.match(src, /import \{[^}]*\butmForLead\b[^}]*\} from '@\/lib\/attribution'/, name)
    assert.match(src, /utm(: |\s*=\s*)utmForLead\(window\.location\.search, readUtm\)/, name)
  }
})

// ---- PR 294, recenzja 1.01: kanal przezywa przeladowanie, kategorie zrodel, wycofanie zgody ----
test('kanal: wejscie z Google -> przeladowanie z wlasnym adresem -> zrodlo zostaje (za zgoda)', () => {
  registerMarketingConsentCheck(() => true); registerChannelConsentCheck(() => true)
  const st = memStorage()
  try {
    clearLeadChannel()
    assert.equal(captureLeadChannel('', 'https://www.google.com/'), 'google')
    assert.equal(rememberLeadChannel(st), 'google')
    assert.equal(readStoredLeadChannel(st), 'google')
    // pelne przeladowanie: nowa pamiec strony, referrer = wlasna domena (null), storage zostaje
    clearLeadChannel()
    assert.equal(captureLeadChannel('', 'https://www.investrent.com.pl/'), null)
    assert.equal(rememberLeadChannel(st), 'google')
    assert.equal(getLeadChannel(st), 'google')
    assert.equal(withAttribution({ source: 'contact_form' }, null, st).attribution.channel, 'google')
    // pusty referrer po przeladowaniu ("bezposrednio") nie nadpisuje zapisanego zrodla
    clearLeadChannel()
    assert.equal(captureLeadChannel('', ''), 'bezposrednio')
    assert.equal(rememberLeadChannel(st), 'google')
    assert.equal(readStoredLeadChannel(st), 'google')
  } finally { clearLeadChannel(); registerMarketingConsentCheck(null) }
})

test('kanal: "bezposrednio" ustepuje realnemu zrodlu z pozniejszego wejscia, odwrotnie nie', () => {
  const st = memStorage()
  registerMarketingConsentCheck(() => true); registerChannelConsentCheck(() => true)
  try {
    clearLeadChannel(); captureLeadChannel('', '')
    assert.equal(rememberLeadChannel(st), 'bezposrednio')
    clearLeadChannel(); captureLeadChannel('', 'https://www.bing.com/')
    assert.equal(rememberLeadChannel(st), 'bing')
    clearLeadChannel(); captureLeadChannel('', 'https://www.facebook.com/')
    assert.equal(rememberLeadChannel(st), 'bing')
  } finally { clearLeadChannel(); registerMarketingConsentCheck(null); registerChannelConsentCheck(null) }
})

test('kanal: brak zgody = nic w sessionStorage i nic w wysylce', () => {
  registerMarketingConsentCheck(() => false)
  try {
    clearLeadChannel(); captureLeadChannel('', 'https://www.google.com/')
    assert.equal(rememberLeadChannel(), null)
    assert.equal(getLeadChannel(), null)
    assert.deepEqual(withAttribution({ source: 'contact_form' }), { source: 'contact_form' })
  } finally { clearLeadChannel(); registerMarketingConsentCheck(null) }
  // brak zarejestrowanej bramki = odmowa
  clearLeadChannel(); captureLeadChannel('', 'https://www.google.com/')
  assert.equal(rememberLeadChannel(), null)
  clearLeadChannel()
})

test('kanal: zgoda po wejsciu zapisuje kanal z pamieci, UTM go nie kasuje, wycofanie zostawia nic', () => {
  const st = memStorage()
  clearLeadChannel(); captureLeadChannel('', 'https://chatgpt.com/')
  assert.equal(st._m.size, 0) // przed zgoda storage pusty
  registerMarketingConsentCheck(() => true); registerChannelConsentCheck(() => true)
  try {
    assert.equal(rememberLeadChannel(st), 'asystent-ai')
    assert.equal(JSON.parse(st._m.get(ATTRIBUTION_STORAGE_KEY)).channel, 'asystent-ai')
    captureAttribution('?utm_source=meta&utm_campaign=c1', st, '/kontakt')
    assert.equal(readStoredLeadChannel(st), 'asystent-ai')
    assert.equal(readStoredAttribution(st).utm_source, 'meta')
  } finally { registerMarketingConsentCheck(null) }
  // wycofanie: consentStore kasuje klucz, aplikacja czysci pamiec strony
  st._m.delete(ATTRIBUTION_STORAGE_KEY)
  clearLeadChannel()
  registerMarketingConsentCheck(() => false)
  try {
    assert.equal(getLeadChannel(), null)
    assert.equal(readStoredLeadChannel(st), null)
    assert.deepEqual(withAttribution({ source: 'contact_form' }), { source: 'contact_form' })
  } finally { registerMarketingConsentCheck(null) }
})

test('kanal w storage: zla wartosc (reczna edycja) jest ignorowana, zepsuty storage nie rzuca', () => {
  const st = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ channel: 'http://zle.pl', utm_source: 'a' }) })
  assert.equal(readStoredLeadChannel(st), null)
  assert.equal(readStoredLeadChannel(brokenStorage), null)
})

test('slownik UTM: kazde zrodlo z utmSlownik.ts ma jawna kategorie z listy (nowe zrodlo bez kategorii obleje test)', () => {
  for (const [key, v] of Object.entries(UTM_SLOWNIK)) {
    const cat = UTM_SOURCE_CHANNEL[v.utm_source]
    assert.ok(cat && LEAD_CHANNELS.includes(cat), `zrodlo ${v.utm_source} (${key}) bez kategorii w UTM_SOURCE_CHANNEL`)
    assert.equal(classifyLeadChannel(`?utm_source=${v.utm_source}`, ''), cat)
  }
  assert.equal(classifyLeadChannel('?utm_source=google_gbp&utm_medium=organic', ''), 'google')
})

test('uwagi 3 i 4: fbclid/gclid bez zrodla, aplikacja Google na Androidzie, poczta i logowanie Google', () => {
  assert.equal(classifyLeadChannel('?fbclid=abc', ''), 'facebook')
  assert.equal(classifyLeadChannel('?gclid=abc', ''), 'google')
  assert.equal(classifyLeadChannel('?gbraid=abc', ''), 'google')
  assert.equal(classifyLeadChannel('?fbclid=', ''), 'bezposrednio')
  assert.equal(classifyLeadChannel('?fbclid=abc', 'https://www.investrent.com.pl/'), null)
  assert.equal(classifyLeadChannel('', 'android-app://com.google.android.googlequicksearchbox/'), 'google')
  assert.equal(classifyLeadChannel('', 'android-app://com.example.other/'), 'inne')
  assert.equal(classifyLeadChannel('', 'https://mail.google.com/'), 'inne')
  assert.equal(classifyLeadChannel('', 'https://accounts.google.com/'), 'inne')
  assert.equal(classifyLeadChannel('', 'https://www.google.pl/'), 'google')
  assert.equal(classifyLeadChannel('?utm_source=mail.google.com', ''), 'inne')
})

test('oddzwon z kalkulatora: attribution (z kanalem) idzie do CRM, ale tylko ten sam obiekt co w leadzie, bez wlasnego dostepu do kanalu i zgod', () => {
  const src = readFileSync(new URL('./phoneBlockSubmit.ts', import.meta.url), 'utf8')
  // callback wysyla pole attribution, jesli niepuste
  assert.ok(/attribution:\s*input\.attribution/.test(src) && /isEmptyAttribution\(input\.attribution\)/.test(src))
  // adapter nie czyta kanalu ani sessionStorage sam: zgode Marketingowe i date zgody pilnuje wylacznie attribution.ts (getAttribution)
  assert.ok(!/channel|sessionStorage|ir_attr|getLeadChannel/.test(src.replace(/\/\/.*$/gm, '')))
  const ui = readFileSync(new URL('../app/(pl)/wycena/PhoneBlock.tsx', import.meta.url), 'utf8')
  // ten sam obiekt trafia do callbacku i do lead-fallbacku
  assert.ok(/attributionWithGclid\(getAttribution\(\)/.test(ui))
  assert.ok(/utm, attribution, turnstileToken: tsToken/.test(ui))
  assert.ok(/buildLeadRequest\(\{[^}]*attribution/.test(ui))
})

// ---- PR 294, Prawnik 1.01: kanal tylko przy zgodzie udzielonej pod nowym tekstem; ir_attr kasowany zawsze bez zgody ----
test('CHANNEL_CONSENT_FROM: data wdrozenia nowych tekstow; zgoda sprzed tej daty nie obejmuje kanalu', () => {
  assert.equal(typeof CHANNEL_CONSENT_FROM, 'number')
  assert.equal(channelConsentOk({ attribution: true, ts: CHANNEL_CONSENT_FROM - 1 }), false)
  assert.equal(channelConsentOk({ attribution: true, ts: CHANNEL_CONSENT_FROM }), true)
})

test('channelConsentOk: null, zgoda starsza, rowna, nowsza, brak/uszkodzone ts, brak zgody Marketingowe', () => {
  const from = 1_800_000_000_000
  assert.equal(channelConsentOk({ attribution: true, ts: from + 1 }, null), false)
  assert.equal(channelConsentOk({ attribution: true, ts: from - 1 }, from), false)
  assert.equal(channelConsentOk({ attribution: true, ts: from }, from), true)
  assert.equal(channelConsentOk({ attribution: true, ts: from + 86_400_000 }, from), true)
  assert.equal(channelConsentOk({ attribution: false, ts: from + 1 }, from), false)
  for (const ts of [undefined, null, NaN, Infinity, '1800000000001', {}, []]) {
    assert.equal(channelConsentOk({ attribution: true, ts }, from), false, `ts=${String(ts)}`)
  }
  assert.equal(channelConsentOk({ attribution: true }, from), false)
  assert.equal(channelConsentOk(null, from), false)
  assert.equal(channelConsentOk(undefined, from), false)
  assert.equal(channelConsentOk({ attribution: true, ts: from }, NaN), false)
  // getter rzucajacy wyjatek nie przerywa
  const bad = { get attribution() { throw new Error('x') } }
  assert.equal(channelConsentOk(bad, from), false)
})

test('bramka kanalu wylaczona (stara zgoda): kanal nie jest zapisywany, czytany ani wysylany, a UTM dziala jak dotad', () => {
  const st = memStorage()
  registerMarketingConsentCheck(() => true)
  registerChannelConsentCheck(() => false)
  try {
    clearLeadChannel(); captureLeadChannel('', 'https://www.google.com/')
    assert.equal(rememberLeadChannel(st), null)
    assert.equal(st._m.size, 0)
    assert.equal(getLeadChannel(st), null)
    // payload, ktory juz ma kanal, traci go; reszta attribution zostaje
    assert.deepEqual(withAttribution({ source: 'x', attribution: { utm_source: 'meta', channel: 'google' } }, null, st), { source: 'x', attribution: { utm_source: 'meta' } })
    assert.deepEqual(withAttribution({ source: 'x', attribution: { channel: 'google' } }, null, st), { source: 'x', attribution: null })
    // UTM z zapisanej atrybucji wychodzi bez kanalu
    assert.deepEqual(withAttribution({ source: 'x' }, { utm_source: 'meta' }, st), { source: 'x', attribution: { utm_source: 'meta' } })
    // nawet gdy w storage lezy stary wpis z kanalem (np. reczna edycja), nie wychodzi
    const st2 = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'meta', channel: 'google' }) })
    assert.equal(getLeadChannel(st2), null)
    assert.equal('channel' in (withAttribution({ source: 'x' }, readStoredAttribution(st2), st2).attribution ?? {}), false)
  } finally { clearLeadChannel(); registerMarketingConsentCheck(null); registerChannelConsentCheck(null) }
})

test('bramka kanalu wlaczona: kanal dziala (zgoda nowsza)', () => {
  const st = memStorage()
  registerMarketingConsentCheck(() => true)
  registerChannelConsentCheck(() => true)
  try {
    clearLeadChannel(); captureLeadChannel('', 'https://www.google.com/')
    assert.equal(rememberLeadChannel(st), 'google')
    assert.equal(withAttribution({ source: 'x' }, null, st).attribution.channel, 'google')
  } finally { clearLeadChannel(); registerMarketingConsentCheck(null); registerChannelConsentCheck(null) }
})

test('bez zarejestrowanej bramki kanalu = odmowa (nawet przy zgodzie Marketingowe)', () => {
  registerMarketingConsentCheck(() => true)
  registerChannelConsentCheck(null)
  try {
    clearLeadChannel(); captureLeadChannel('', 'https://www.google.com/')
    assert.equal(rememberLeadChannel(memStorage()), null)
    assert.equal('attribution' in withAttribution({ source: 'x' }, null, memStorage()), false)
  } finally { clearLeadChannel(); registerMarketingConsentCheck(null); registerChannelConsentCheck(null) }
})

test('clearStoredAttribution: kasuje ir_attr, nie rzuca przy zepsutym storage i braku storage', () => {
  const m = new Map([[ATTRIBUTION_STORAGE_KEY, '{"utm_source":"a"}']])
  const st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }
  clearStoredAttribution(st)
  assert.equal(m.size, 0)
  assert.doesNotThrow(() => clearStoredAttribution({ getItem() { return null }, setItem() {}, removeItem() { throw new Error('x') } }))
  assert.doesNotThrow(() => clearStoredAttribution(null))
  assert.doesNotThrow(() => clearStoredAttribution({ getItem() { return null }, setItem() {} }))
})

test('AttributionCapture: ir_attr kasowany zawsze, gdy brak zgody Marketingowe (takze przy starcie, wycofanie w innej karcie), i rejestruje bramke kanalu', () => {
  const src = readFileSync(new URL('../components/AttributionCapture.tsx', import.meta.url), 'utf8')
  assert.ok(/if \(!hasAttributionConsent\(\)\) clearStoredAttribution\(\)/.test(src))
  assert.ok(/registerChannelConsentCheck\(hasChannelConsent\)/.test(src))
  assert.ok(/clearLeadChannel\(\)[^\n]*\n\s*clearStoredAttribution\(\)/.test(src))
  const store = readFileSync(new URL('./consentStore.ts', import.meta.url), 'utf8')
  assert.ok(/export function hasChannelConsent\(\): boolean \{ return channelConsentOk\(getConsent\(\)\) \}/.test(store))
})

// ---- PR 294, recenzja Codexa na b14d6183: jedna bramka kanalu (gateChannel) w dwoch waskich gardlach; test tabelaryczny ----
function gates(marketing, channel) { registerMarketingConsentCheck(() => marketing); registerChannelConsentCheck(() => channel) }
function resetGates() { clearLeadChannel(); registerMarketingConsentCheck(null); registerChannelConsentCheck(null) }

test('gateChannel: bramka zamknieta usuwa tylko channel, otwarta zostawia obiekt bez zmian', () => {
  gates(true, false)
  try {
    const o = { utm_source: 'meta', channel: 'google' }
    assert.deepEqual(gateChannel(o), { utm_source: 'meta' })
    assert.deepEqual(o, { utm_source: 'meta', channel: 'google' }) // nie mutuje
    assert.equal(gateChannel(null), null)
    assert.equal(gateChannel(undefined), undefined)
    const noCh = { utm_source: 'meta' }
    assert.equal(gateChannel(noCh), noCh)
  } finally { resetGates() }
  gates(true, true)
  try { const o = { channel: 'google' }; assert.equal(gateChannel(o), o) } finally { resetGates() }
  // marketing zamkniete = bramka kanalu zamknieta, nawet gdy druga bramka mowi tak
  gates(false, true)
  try { assert.deepEqual(gateChannel({ channel: 'google', utm_source: 'a' }), { utm_source: 'a' }) } finally { resetGates() }
})

// Kazda droga, ktora kanal moze wejsc na wyjscie: pamiec strony, ir_attr, payload, jawny argument.
const PATHS = {
  'pamiec strony': { setup: () => { clearLeadChannel(); captureLeadChannel('', 'https://www.google.com/') }, storage: () => memStorage(), payload: () => ({ source: 'x' }), arg: () => ({ utm_source: 'meta' }) },
  'ir_attr': { setup: () => clearLeadChannel(), storage: () => memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'meta', channel: 'google' }) }), payload: () => ({ source: 'x' }), arg: () => ({ utm_source: 'meta' }) },
  'payload': { setup: () => clearLeadChannel(), storage: () => memStorage(), payload: () => ({ source: 'x', attribution: { utm_source: 'meta', channel: 'google' } }), arg: () => ({ utm_source: 'meta' }) },
  'jawny argument': { setup: () => clearLeadChannel(), storage: () => memStorage(), payload: () => ({ source: 'x' }), arg: () => ({ utm_source: 'meta', channel: 'google' }) },
}
for (const [name, path] of Object.entries(PATHS)) {
  test(`kanal: droga "${name}" x bramka zamknieta = brak kanalu na wyjsciu i w zapisie, UTM zostaje`, () => {
    for (const [marketing, channel] of [[true, false], [false, false], [false, true]]) {
      gates(marketing, channel)
      try {
        path.setup()
        const st = path.storage()
        const out = withAttribution(path.payload(), path.arg(), st)
        assert.ok(!JSON.stringify(out).includes('"channel"'), `wyjscie: ${JSON.stringify(out)}`)
        // zapisy do ir_attr przez oba zapisujace wejscia
        if (marketing) {
          captureAttribution('?utm_source=meta&utm_campaign=c1', st, '/kontakt')
          rememberLeadChannel(st)
          const raw = st.getItem(ATTRIBUTION_STORAGE_KEY)
          assert.ok(raw === null || !raw.includes('channel'), `zapis: ${raw}`)
          assert.equal(readStoredLeadChannel(st), null)
          assert.equal(getLeadChannel(st), null)
        }
      } finally { resetGates() }
    }
    // UTM zostaje na wyjsciu przy bramce kanalu zamknietej (zgoda Marketingowe otwarta)
    gates(true, false)
    try {
      path.setup()
      const out = withAttribution(path.payload(), path.arg(), path.storage())
      assert.equal(out.attribution?.utm_source, 'meta')
    } finally { resetGates() }
  })
  test(`kanal: droga "${name}" x bramka otwarta = kanal jest`, () => {
    gates(true, true)
    try {
      path.setup()
      const st = path.storage()
      const out = withAttribution(path.payload(), path.arg(), st)
      assert.equal(out.attribution?.channel, 'google', `wyjscie: ${JSON.stringify(out)}`)
    } finally { resetGates() }
  })
}

test('captureAttribution przy bramce zamknietej nie przepisuje starego kanalu z ir_attr, UTM zapisuje', () => {
  gates(true, false)
  try {
    const st = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'a', channel: 'google' }) })
    captureAttribution('?utm_source=meta&utm_campaign=c1', st, '/kontakt')
    const o = JSON.parse(st.getItem(ATTRIBUTION_STORAGE_KEY))
    assert.equal(o.utm_source, 'meta')
    assert.equal('channel' in o, false)
  } finally { resetGates() }
  gates(true, true)
  try {
    const st = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'a', channel: 'google' }) })
    captureAttribution('?utm_source=meta&utm_campaign=c1', st, '/kontakt')
    assert.equal(JSON.parse(st.getItem(ATTRIBUTION_STORAGE_KEY)).channel, 'google')
  } finally { resetGates() }
})

// ---- PR 294, recenzja Codexa (rec_c_www294d): zapis do ir_attr tylko przez gateChannel; landing_page zostaje przy zamknietej bramce ----
test('writeAttrStore: zapis obiektu z channel przy zamknietej bramce = w ir_attr brak channel, reszta zostaje; otwarta = channel jest', () => {
  const obj = () => ({ utm_source: 'meta', landing_page: '/kontakt', channel: 'google' })
  for (const [marketing, channel] of [[true, false], [false, false], [false, true]]) {
    gates(marketing, channel)
    try {
      const st = memStorage()
      writeAttrStore(st, obj())
      const o = JSON.parse(st.getItem(ATTRIBUTION_STORAGE_KEY))
      assert.equal('channel' in o, false, `bramka ${marketing}/${channel}: ${JSON.stringify(o)}`)
      assert.equal(o.utm_source, 'meta')
      assert.equal(o.landing_page, '/kontakt')
    } finally { resetGates() }
  }
  gates(true, true)
  try {
    const st = memStorage()
    writeAttrStore(st, obj())
    assert.equal(JSON.parse(st.getItem(ATTRIBUTION_STORAGE_KEY)).channel, 'google')
  } finally { resetGates() }
  // brak storage i zepsuty storage nie rzucaja
  assert.doesNotThrow(() => writeAttrStore(null, obj()))
  assert.doesNotThrow(() => writeAttrStore(brokenStorage, obj()))
})

test('zrodlo: jedyny zapis do ir_attr w attribution.ts to writeAttrStore i idzie przez gateChannel', () => {
  const src = readFileSync(new URL('./attribution.ts', import.meta.url), 'utf8')
  const writes = src.split('\n').filter(l => /setItem\(\s*ATTRIBUTION_STORAGE_KEY/.test(l))
  assert.equal(writes.length, 1, writes.join('\n'))
  assert.ok(/gateChannel\(/.test(writes[0]), writes[0])
  assert.ok(/function writeAttrStore\(/.test(src))
  // pozostale moduly nie zapisuja ir_attr bokiem
  for (const f of ['../components/AttributionCapture.tsx', './consentStore.ts']) {
    assert.ok(!/setItem\(\s*(ATTRIBUTION_STORAGE_KEY|ATTRIBUTION_SESSION_KEY|'ir_attr')/.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f)
  }
})

test('landing_page zostaje przy zamknietej bramce kanalu: w zapisie ir_attr i na wyjsciu, obok UTM', () => {
  gates(true, false)
  try {
    const st = memStorage({ [ATTRIBUTION_STORAGE_KEY]: JSON.stringify({ utm_source: 'a', channel: 'google' }) })
    captureAttribution('?utm_source=meta&utm_campaign=c1', st, '/kontakt')
    const o = JSON.parse(st.getItem(ATTRIBUTION_STORAGE_KEY))
    assert.equal(o.landing_page, '/kontakt')
    assert.equal(o.utm_source, 'meta')
    assert.equal('channel' in o, false)
    const out = withAttribution({ source: 'x' }, readStoredAttribution(st), st)
    assert.deepEqual(out.attribution, { utm_source: 'meta', utm_campaign: 'c1', landing_page: '/kontakt' })
    // jawny argument z landing_page i channel: landing_page zostaje, channel znika
    const out2 = withAttribution({ source: 'x' }, { landing_page: '/oferty', channel: 'google' }, st)
    assert.deepEqual(out2.attribution, { landing_page: '/oferty' })
    const out3 = withAttribution({ source: 'x', attribution: { landing_page: '/oferty', channel: 'google' } }, null, st)
    assert.deepEqual(out3.attribution, { landing_page: '/oferty' })
  } finally { resetGates() }
})
