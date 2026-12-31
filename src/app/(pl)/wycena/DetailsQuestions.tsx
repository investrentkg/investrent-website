"use client"
import { useState } from 'react'
import { WYCENA_DETAILS_ON, detailsPayload, sendDetails, takeDetailsApiBaseUrl, takeDetailsGrant, visibleQuestions, type DetailsAnswers, type DetailsKey } from '@/lib/wycenaDetails'
import { DETAILS_TEXTS as D } from './detailsTexts'

// Pytania pod potwierdzeniem "otrzymalismy Twoj numer" (renderowane dopiero po potwierdzonym zapisie). Teksty 1:1 z makiety v2.

const label: React.CSSProperties = { display: 'block', fontWeight: 600, fontSize: 14, color: '#0d2a5c', margin: '14px 0 6px' }
const chip = (on: boolean): React.CSSProperties => ({
  minHeight: 44, minWidth: 44, padding: '0 15px', borderRadius: 999, fontWeight: 600, fontSize: 15, cursor: 'pointer',
  border: `1px solid ${on ? '#0d2a5c' : '#94a3b8'}`, background: on ? '#0d2a5c' : '#fff', color: on ? '#fff' : '#0d2a5c',
})

export default function DetailsQuestions({ phone, pricesShown }: { phone: string; pricesShown: boolean }) {
  const [grant] = useState(() => (WYCENA_DETAILS_ON ? takeDetailsGrant() : null))
  const [apiBaseUrl] = useState(() => (WYCENA_DETAILS_ON ? takeDetailsApiBaseUrl() : null))
  const [answers, setAnswers] = useState<DetailsAnswers>({})
  const [step, setStep] = useState<'ask' | 'sent' | 'skipped'>('ask')
  if (!grant || !apiBaseUrl || step === 'skipped') return null
  if (step === 'sent') return <p role="status" style={{ margin: '12px 0 0', color: '#374151', fontSize: 15 }}>{D.thanks}</p>

  const note = pricesShown ? (answers.property_type === 'dom' ? D.notHouses : answers.property_type === 'dzialka' ? D.notPlots : null) : null

  function add() {
    const payload = detailsPayload(answers)
    if (!payload || !grant) return
    setStep('sent')
    void sendDetails(`${apiBaseUrl}/api/public/valuation/details`, { grant, phone: phone.trim(), answers: payload })
  }

  function group(key: DetailsKey) {
    const q = D.questions[key]
    return (
      <div key={key} role="group" aria-labelledby={`wy-d-${key}`}>
        <span id={`wy-d-${key}`} style={label}>{q.label}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {q.options.map(([value, text]) => (
            <button key={value} type="button" aria-pressed={answers[key] === value} style={chip(answers[key] === value)}
              onClick={() => setAnswers(a => ({ ...a, [key]: a[key] === value ? undefined : value }))}>{text}</button>
          ))}
        </div>
        {key === 'property_type' && note && <p style={{ fontSize: 13, color: '#465064', margin: '10px 0 0' }}>{note}</p>}
      </div>
    )
  }

  return (
    <div style={{ textAlign: 'left', marginTop: 18 }}>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0d2a5c', margin: '0 0 8px', lineHeight: 1.3 }}>{D.title}</h3>
      <p style={{ margin: '12px 0 0', color: '#374151', fontSize: 15 }}>{D.optional}</p>
      {visibleQuestions(answers.property_type).map(group)}
      <button type="button" className="wy-btn" style={{ marginTop: 16 }} onClick={add}>{D.add}</button>
      <button type="button" onClick={() => setStep('skipped')}
        style={{ display: 'block', width: '100%', minHeight: 44, background: 'none', border: 0, color: '#1a4fa0', textDecoration: 'underline', fontSize: 15, marginTop: 4, cursor: 'pointer' }}>{D.skip}</button>
    </div>
  )
}
