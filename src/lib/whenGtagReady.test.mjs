import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { whenGtagReady } from './whenGtagReady.ts'

test('wysyła od razu, gdy gtag już jest', () => {
  let sent = 0
  whenGtagReady(() => { sent += 1 }, () => true)
  assert.equal(sent, 1)
})

test('czeka na gtag i wysyła dokładnie raz', async () => {
  let sent = 0
  let ready = false
  whenGtagReady(() => { sent += 1 }, () => ready, 5, 100)
  assert.equal(sent, 0)
  ready = true
  await sleep(40)
  assert.equal(sent, 1)
})

test('anulowanie (cofnięta zgoda, odmontowanie) nic nie wysyła', async () => {
  let sent = 0
  let ready = false
  const cancel = whenGtagReady(() => { sent += 1 }, () => ready, 5, 100)
  cancel()
  ready = true
  await sleep(30)
  assert.equal(sent, 0)
})

test('rezygnuje po limicie prób', async () => {
  let checks = 0
  whenGtagReady(() => assert.fail('nie powinno wysłać'), () => { checks += 1; return false }, 1, 3)
  await sleep(40)
  assert.equal(checks, 3)
})