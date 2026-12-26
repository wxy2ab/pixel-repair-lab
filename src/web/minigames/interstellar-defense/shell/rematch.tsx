// After a battle whose rules one has chosen oneself: the very same one again, dice and all, and the letters that make it on another device.
import { useState } from 'react'
import { codeOf } from '../codes'
import { say } from '../desk'
import { Glyph } from '../glyphs'
import type { Session } from '../session'
import type { Desk } from './App'
import { planOfEndless, planOfFree, newSession } from '../plan'
import { readSave } from '../save'
import { copy } from './parts'

export function Rematch({ desk: { locale, begin }, session: { plan } }: { desk: Desk; session: Session }) {
  const s = say(locale), { free, endless, purpose } = plan, [copied, setCopied] = useState<boolean | null>(null)
  // A practice from the replay of a watch offers nothing of the kind: it would take the place of a watch that is still going on.
  if (endless && purpose === 'endless') return <div className="fl-rematch"><p><small>{s('这一班的种子', 'Seed of this watch')}</small><b>{endless.seed}</b></p><button type="button" className="df-plain" onClick={() => begin(planOfEndless(endless, newSession(), readSave().duties))}><Glyph name="dice" size={18} />{s('同种子再守一次', 'The same waves again')}</button></div>
  if (!free || purpose !== 'free') return null
  const seed = plan.battleSeed, code = codeOf(free, seed)
  return <div className="fl-rematch"><p><small>{s('对战码', 'Battle code')}</small><b>{code}</b></p>
    <button type="button" className="df-plain" onClick={() => begin(planOfFree({ ...free, seed }, newSession(), readSave().duties))}><Glyph name="dice" size={18} />{s('同种子再战', 'The same battle again')}</button>
    <button type="button" className="df-plain" onClick={() => void copy(code).then(setCopied)}>{copied === null ? s('复制对战码', 'Copy the code') : copied ? s('已复制', 'Copied') : s('复制不了，请手抄', 'Please write it down')}</button></div>
}
