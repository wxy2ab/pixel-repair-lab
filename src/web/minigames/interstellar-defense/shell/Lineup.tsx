// Both armies face to face before the battle: the ten of either side in their colours. Whoever is pointed at shows whom he beats and whom
// he fears over there, out of the very table the radar and the generals read.
import { useState } from 'react'
import type { Locale } from '../../../../shared/types'
import { raceById, unitIndex, UNITS } from '../content'
import { rivals } from '../counters'
import { hush, say } from '../desk'
import { Glyph, klassGlyph, raceGlyph } from '../glyphs'
import { KLASSES } from '../klass'
import type { RaceId, UnitDef } from '../types'
import { Portrait, useNear } from './codex/faces'
import { troopsOf } from './codex/facts'
import { RACE_TONE } from './parts'

interface Point { side: 0 | 1; unit: UnitDef }
export function Lineup({ own, foe, locale, watching, onUnit }: { own: RaceId; foe: RaceId; locale: Locale; /** Nobody of them is the player's. */ watching: boolean; /** Opens the page of a soldier in the codex. */ onUnit?: (id: string) => void }) {
  const s = say(locale), [picked, setPicked] = useState<Point | null>(null), [seen, setSeen] = useState<Point | null>(null), [ref, near] = useNear<HTMLElement>()
  const races = [own, foe] as const, valid = (o: Point | null) => o && o.unit.race === races[o.side] ? o : null, at = valid(seen) ?? valid(picked), found = at && rivals(unitIndex.get(at.unit.id)!, races[1 - at.side]), good = new Set(found?.good), bad = new Set(found?.bad)
  const names = (list: readonly number[]) => list.map(k => UNITS[k].name[locale]).join(s('、', ', '))
  return <section ref={ref} className="fl-lineup" aria-label={s('两军的兵种', 'Both armies')}>
    {([0, 1] as const).map(side => <div key={side} data-side={side} style={hush({ '--race': RACE_TONE[races[side]] })}>
      <h2><Glyph name={raceGlyph(races[side])} size={20} />{raceById.get(races[side])!.name[locale]}<small>{watching ? side ? s('红方', 'Red side') : s('蓝方', 'Blue side') : side ? s('对手', 'Opponent') : s('你', 'You')}</small></h2>
      <ul>{troopsOf(races[side]).map(unit => {
        const k = unitIndex.get(unit.id)!, over = at && at.side !== side, mark = over ? good.has(k) ? 'good' : bad.has(k) ? 'bad' : 'none' : undefined, me = at?.side === side && at.unit === unit
        return <li key={unit.id}><button type="button" data-mark={mark} aria-pressed={picked?.side === side && picked.unit === unit} data-me={me || undefined} title={KLASSES[unit.klass].name[locale]}
          onClick={() => setPicked(picked?.side === side && picked.unit === unit ? null : { side, unit })} onPointerEnter={event => { if (event.pointerType === 'mouse') setSeen({ side, unit }) }} onPointerLeave={() => setSeen(null)}>
          <Portrait unit={unit} side={side} wanted={near} /><b>{unit.name[locale]}</b><i><Glyph name={mark === 'good' ? 'up' : mark === 'bad' ? 'warning' : klassGlyph(unit.klass)} size={13} /></i></button></li>
      })}</ul></div>)}
    <p role="status">{at ? <><b>{at.unit.name[locale]}</b><span>{KLASSES[at.unit.klass].name[locale]}</span>
      {found!.good.length > 0 && <span data-good>{s('克制 ', 'Beats ')}{names(found!.good)}</span>}{found!.bad.length > 0 && <span data-bad>{s('害怕 ', 'Fears ')}{names(found!.bad)}</span>}{!found!.good.length && !found!.bad.length && <span>{s('和对面谁都差不多', 'About even with everybody over there')}</span>}
      {onUnit && valid(picked) && <button type="button" onClick={() => onUnit(at.unit.id)}><Glyph name="book" size={15} />{s('看图鉴', 'Codex')}</button>}</> : <span>{s('点一个兵，看他克制对面的谁、又怕谁', 'Pick a soldier to see whom he beats over there, and whom he fears')}</span>}</p>
  </section>
}
