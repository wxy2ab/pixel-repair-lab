// All fifty at a glance, people by people, and below them everybody who does not count: hatchlings, splinters, hired hands, relics.
import { useEffect, useRef, type ReactNode } from 'react'
import { raceById } from '../../content'
import { hush, Role, say } from '../../desk'
import { Glyph, raceGlyph } from '../../glyphs'
import { records } from '../../store'
import { folds } from '../../text'
import type { RaceId, UnitDef } from '../../types'
import type { Desk } from '../App'
import { RACE_TONE } from '../parts'
import { Portrait, useNear } from './faces'
import { FIFTY, known, OTHERS, PEOPLES, raceOf, troopsOf } from './facts'

export type Part = RaceId | 'others'
export const isPart = (id: string): id is Part => id === 'others' || PEOPLES.includes(id as RaceId)

export function Roster({ desk, part, onTurn }: { desk: Desk; /** The people it is opened at. */ part?: Part; onTurn: (id: string) => void }) {
  const { locale, still, go } = desk, s = say(locale), met = new Set(records.read().met), n = known([...met]), home = useRef<HTMLDivElement>(null)
  const show = (id: Part, smooth: boolean) => home.current?.querySelector(`[data-part=${id}]`)?.scrollIntoView({ behavior: smooth && !still ? 'smooth' : 'auto', block: 'start' })
  // Whoever comes back from a soldier finds himself among his people again.
  const first = useRef(part)
  useEffect(() => { if (first.current && first.current !== PEOPLES[0]) show(first.current, false) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="cx-roster" ref={home}>
    <header className="cx-count"><p><b>{s(`已遇到 ${n} / ${FIFTY.length}`, `Met ${n} of ${FIFTY.length}`)}</b><span>{s('在任何一场战斗里碰上过，就算遇到。没遇到的也能先看。', 'Whoever has been in one of your battles counts as met. All the others can be looked up as well.')}</span></p>
      <i className="cx-bar" aria-hidden="true"><i style={{ width: n / FIFTY.length * 100 + '%' }} /></i>
      <nav className="fl-chapters" aria-label={s('跳到哪一族', 'Go to')}>{PEOPLES.map(race => <button type="button" key={race} onClick={() => { show(race, true); onTurn(race) }} style={hush({ '--race': RACE_TONE[race] })}><Glyph name={raceGlyph(race)} size={18} />{raceById.get(race)!.name[locale]}</button>)}<button type="button" onClick={() => { show('others', true); onTurn('others') }}><Glyph name="relics" size={18} />{s('不计数的', 'Not counted')}</button></nav></header>
    {PEOPLES.map(race => { const { name, tip, gift } = raceById.get(race)!, own = troopsOf(race); return <Shelf key={race} part={race} tone={RACE_TONE[race]} title={<><Glyph name={raceGlyph(race)} size={26} />{name[locale]}<small>{own.filter(unit => met.has(unit.id)).length} / {own.length}</small></>}
      text={<>{folds(tip[locale])}{s('。', '. ')}<b>{gift.name[locale]}</b>{s('：', ': ')}{folds(gift.tip[locale])}{s('。', '.')}</>} units={own} met={met} desk={desk} onOpen={id => go({ at: 'archive', shelf: 'codex', id })} /> })}
    <Shelf part="others" tone="#a9b6d8" title={<><Glyph name="relics" size={26} />{s('不算在五十种里', 'Not among the fifty')}</>} text={s('幼体、分裂出来的、花钱雇的，和一直就在这里的。他们不出自兵营，也不练兵。', 'Hatchlings, splinters, hired hands, and whoever has always been here. No camp sends them, and nobody drills them.')} units={OTHERS} met={null} desk={desk} onOpen={id => go({ at: 'archive', shelf: 'codex', id })} />
  </div>
}
function Shelf({ part, tone, title, text, units, met, desk: { locale }, onOpen }: { part: Part; tone: string; title: ReactNode; text: ReactNode; units: readonly UnitDef[]; met: ReadonlySet<string> | null; desk: Desk; onOpen: (id: string) => void }) {
  const s = say(locale), [ref, near] = useNear<HTMLElement>()
  return <section ref={ref} className="cx-people" data-part={part} style={hush({ '--race': tone })}><h2>{title}</h2><p>{text}</p>
    <ul>{units.map(unit => { const seen = !met || met.has(unit.id); return <li key={unit.id}><button type="button" data-unseen={!seen || undefined} data-unit={unit.id} onClick={() => onOpen(unit.id)}><Portrait unit={unit} wanted={near} /><span><b>{unit.name[locale]}</b><Role klass={unit.klass} locale={locale} />{!met && raceOf(unit) && <small>{raceOf(unit)!.name[locale]}</small>}{!seen && <small>{s('还没遇到', 'Not met yet')}</small>}</span></button></li> })}</ul></section>
}
