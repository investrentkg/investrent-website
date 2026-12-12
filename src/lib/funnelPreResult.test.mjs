import test from 'node:test'
import assert from 'node:assert/strict'
import { createPreResultSteps } from './funnel.ts'

const spy = () => { const calls = []; return { calls, send: (step, extra) => { calls.push([step, extra]); return true } } }

test('form_visible wychodzi raz, z wariantem', () => {
  const s = spy(); const p = createPreResultSteps(s.send)
  assert.equal(p.formVisible({ variant: 'wynik_v2' }), true)
  assert.equal(p.formVisible({ variant: 'wynik_v2' }), false)
  assert.deepEqual(s.calls, [['form_visible', { variant: 'wynik_v2' }]])
})

test('turnstile_blocked: pierwszy powod wygrywa, raz na wizyte, niezaleznie od form_visible', () => {
  const s = spy(); const p = createPreResultSteps(s.send)
  p.formVisible()
  p.turnstileBlocked('timeout')
  p.turnstileBlocked('blocked')
  assert.deepEqual(s.calls, [['form_visible', {}], ['turnstile_blocked', { reason: 'timeout' }]])
})