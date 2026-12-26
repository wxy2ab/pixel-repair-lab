// The duty seats on the front page, once the last watch has been handed over: five names, and one of them always has the light.
import { useEffect, useState } from 'react'
import { hush, say } from '../desk'
import { VOICES } from '../story/voices'
import type { Locale } from '../../../../shared/types'

const SEATS = ['cendeng', 'xiaohui', 'xianzhao', 'lingqi', 'shanya'] as const, TURN = 3200
export function Seats({ locale, still }: { locale: Locale; still: boolean }) {
  const [on, setOn] = useState(0)
  useEffect(() => { if (still) return; const timer = setInterval(() => { if (!document.hidden) setOn(k => (k + 1) % SEATS.length) }, TURN); return () => clearInterval(timer) }, [still])
  return <div className="fl-seats"><span>{say(locale)('今夜值班', 'On duty tonight')}</span>
    <ul>{SEATS.map((id, k) => { const name = VOICES[id].name[locale]; return <li key={id} data-name={name} data-on={still || k === on || undefined} style={hush({ '--tone': VOICES[id].tone })}>{name}</li> })}</ul></div>
}
