import test from 'node:test'
import assert from 'node:assert/strict'
import { WYCENA_DETAILS_ON, detailsPayload, takeDetailsGrant, visibleQuestions, withDetailsGrantCapture } from './wycenaDetails.ts'
import { postLead } from './leadSubmit.ts'

test('flaga domyslnie OFF', () => { assert.equal(WYCENA_DETAILS_ON, false) })

test('dom bez pietra, dzialka tylko rodzaj, pusto = nic', () => {
  assert.deepEqual(visibleQuestions('dom'), ['property_type', 'rooms', 'condition'])
  assert.deepEqual(detailsPayload({ property_type: 'dom', floor: '4+', rooms: '2' }), { property_type: 'dom', rooms: '2' })
  assert.deepEqual(detailsPayload({ property_type: 'dzialka', rooms: '2', condition: 'dobry' }), { property_type: 'dzialka' })
  assert.equal(detailsPayload({}), null)
  assert.equal(detailsPayload({ rooms: undefined }), null)
})

test('uprawnienie z odpowiedzi /leads; kolejna wysylka bez pola je kasuje', async () => {
  const url = 'https://x/api/public/leads'
  const reply = body => async () => new Response(JSON.stringify(body), { status: 200 })
  assert.deepEqual(await postLead(url, {}, { fetchImpl: reply({ ok: true, details_grant: 'g1' }) }), { ok: true })
  assert.equal(takeDetailsGrant(), 'g1')
  await postLead(url, {}, { fetchImpl: reply({ ok: true }) })
  assert.equal(takeDetailsGrant(), null)
})

test('odpowiedz bez clone nie psuje zapisu', async () => {
  const f = withDetailsGrantCapture(async () => ({ ok: true }))
  assert.deepEqual(await f('https://x/api/public/leads'), { ok: true })
})