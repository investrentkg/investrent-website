// Uruchom: node --test src/lib/wycenaS1Token.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { s1ClickAction, s1FailAction, s1WaitingStep } from './wycenaS1Token.ts'

const base = { autosubmit: true, needsToken: true, hasToken: false, waiting: false, stuck: false, failed: false }

test('flaga OFF: klik bez tokenu = dotychczasowy komunikat, nigdy oczekiwanie ani wyjscie awaryjne', () => {
  for (const waiting of [false, true]) for (const stuck of [false, true]) for (const failed of [false, true]) {
    assert.equal(s1ClickAction({ ...base, autosubmit: false, waiting, stuck, failed }), 'legacy_pending')
  }
})
test('flaga OFF: z tokenem lub bez widgetu = wysylka jak dotad', () => {
  assert.equal(s1ClickAction({ ...base, autosubmit: false, hasToken: true }), 'send')
  assert.equal(s1ClickAction({ ...base, autosubmit: false, needsToken: false }), 'send')
})
test('flaga ON: klik bez tokenu = oczekiwanie, drugi klik ignorowany (brak podwojnej wysylki)', () => {
  assert.equal(s1ClickAction(base), 'wait')
  assert.equal(s1ClickAction({ ...base, waiting: true }), 'ignore')
})
test('flaga ON: token albo brak widgetu = wysylka od razu', () => {
  assert.equal(s1ClickAction({ ...base, hasToken: true }), 'send')
  assert.equal(s1ClickAction({ ...base, needsToken: false }), 'send')
})
test('flaga ON: widget zawieszony lub zepsuty = wyjscie awaryjne (takze podczas oczekiwania)', () => {
  assert.equal(s1ClickAction({ ...base, stuck: true }), 'fallback')
  assert.equal(s1ClickAction({ ...base, failed: true, waiting: true }), 'fallback')
})
test('onFail: flaga OFF wylacza kalkulator jak dotad, flaga ON tylko wyjscie awaryjne', () => {
  assert.equal(s1FailAction(false), 'disable_calculator')
  assert.equal(s1FailAction(true), 'fallback')
})
test('oczekiwanie: token -> wysylka, brak tokenu -> czekaj, timeout/blad -> stop, bez oczekiwania -> nic', () => {
  assert.equal(s1WaitingStep({ waiting: true, hasToken: true, stuck: false, failed: false }), 'send')
  assert.equal(s1WaitingStep({ waiting: true, hasToken: false, stuck: false, failed: false }), 'keep')
  assert.equal(s1WaitingStep({ waiting: true, hasToken: false, stuck: true, failed: false }), 'stop')
  assert.equal(s1WaitingStep({ waiting: true, hasToken: false, stuck: false, failed: true }), 'stop')
  assert.equal(s1WaitingStep({ waiting: false, hasToken: true, stuck: false, failed: false }), 'idle')
})
test('flaga w wycenaFlags.ts: domyslnie OFF, tylko wartosc "on"', () => {
  const src = fs.readFileSync(new URL('./wycenaFlags.ts', import.meta.url), 'utf8')
  assert.match(src, /WYCENA_AUTOSUBMIT_ON_TOKEN: boolean = process\.env\.NEXT_PUBLIC_WYCENA_AUTOSUBMIT_ON_TOKEN === 'on'/)
})
test('WycenaClient: sciezka dotychczasowa zachowana, a nowa za flaga', () => {
  const src = fs.readFileSync(new URL('../app/(pl)/wycena/WycenaClient.tsx', import.meta.url), 'utf8')
  assert.match(src, /s1ClickAction\(\{ autosubmit: WYCENA_AUTOSUBMIT_ON_TOKEN/)
  assert.match(src, /s1FailAction\(WYCENA_AUTOSUBMIT_ON_TOKEN\)/)
  assert.match(src, /setTsNotice\('pending'\)/) // sciezka legacy_pending
  assert.match(src, /setAvailable\(false\)/) // sciezka disable_calculator
})