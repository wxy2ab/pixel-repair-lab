// The page before a watch at the gate without an end: whose watch, where and how hard, the best watch so far, and the one that is still going on.
import { useState } from 'react'
import { BANDS } from '../bands'
import { Terrain } from '../cards'
import { say } from '../desk'
import { Glyph } from '../glyphs'
import { LAYOUTS, MAPS } from '../maps'
import { newSession, planOfEndless, RULES_OF_ENDLESS, WATCHES, type EndlessRules } from '../plan'
import { readSave } from '../save'
import { current, records } from '../store'
import { raceById } from '../content'
import { clock } from '../text'
import type { Desk } from './App'
import { useBattles } from './hooks'
import { Choice, dayOf, Head, RaceChoice } from './parts'
import { progress } from './progress'
import { Rota } from './Rota'
import { SaveCard, TROUBLE } from './Saves'

export function EndlessPage({ desk }: { desk: Desk }) {
  const { locale, go, begin, resume } = desk, s = say(locale), saves = useBattles(), there = saves?.find(o => o.slot === 'endless'), kept = there && current(there) ? there : undefined, { watches } = records.read(), [rules, setRules] = useState<EndlessRules>(() => { const { race, map, band } = readSave().free; return { race, map, band, layout: Math.floor(Math.random() * LAYOUTS) } }), [sure, setSure] = useState(false), [{ finished }] = useState(progress), [sheet, setSheet] = useState(finished)
  const change = (part: Partial<EndlessRules>) => setRules({ ...rules, ...part }), map = MAPS.find(m => m.id === rules.map) ?? MAPS[0], band = BANDS.find(b => b.id === rules.band) ?? BANDS[0], best = watches[rules.race + '|' + band.id], board = Object.entries(watches).sort(([, a], [, b]) => b.wave - a.wave || a.seconds - b.seconds).slice(0, 8)
  const start = () => { if (kept && !sure) { setSure(true); return } begin(planOfEndless(rules, newSession(), readSave().duties)) }
  /** One from another version of the game can only be looked at. */
  const old = there && !kept && <SaveCard save={there} locale={locale}><p className="fl-word">{TROUBLE.foreign[locale]}</p></SaveCard>
  return <main className="interstellar fl-page fl-free" data-testid="interstellar-endless"><Head title={s('无尽守门', 'Endless watch')} sub={RULES_OF_ENDLESS[0][locale].replace(/[。.]$/, '')} back={{ label: s('首页', 'Title page'), go: () => go({ at: 'home' }) }}>
      {finished && <div className="fl-tabs" role="tablist">{[true, false].map(on => <button type="button" key={String(on)} data-sign="page" role="tab" aria-selected={sheet === on} aria-pressed={sheet === on} onClick={() => setSheet(on)}><Glyph name={on ? 'book' : 'gate'} size={18} />{on ? s('轮值表', 'Night rota') : s('自己开一班', 'A watch of your own')}</button>)}</div>}</Head>
    {sheet ? <div className="fl-rota-body">{old}{kept && !kept.shot.plan.endless?.shift && <SaveCard save={kept} locale={locale}><button type="button" className="df-go" onClick={() => resume(kept)}>{s('接着守', 'Back to the watch')}</button></SaveCard>}
      <Rota locale={locale} ready={saves !== null} kept={kept} onStart={rules => begin(planOfEndless(rules, newSession(), readSave().duties))} onResume={resume} /></div> : <><div className="fl-free-body">
      <div className="fl-side"><figure className="fl-field"><Terrain map={map.id} layout={rules.layout} /><figcaption><b>{map.name[locale]}</b><span>{map.tip[locale]}</span></figcaption></figure>
        {board.length > 0 && <section className="fl-board"><h2><Glyph name="star" size={18} />{s('最长的几班', 'The longest watches')}</h2><ol>{board.map(([key, o]) => { const [race, id] = key.split('|'); return <li key={key}><b>{s(`${o.wave} 波`, `${o.wave} waves`)}</b><span>{raceById.get(race as EndlessRules['race'])?.name[locale]} · {BANDS.find(b => b.id === id)?.name[locale]} · {MAPS.find(m => m.id === o.map)?.name[locale]}</span><small>{clock(o.seconds)} · {dayOf(o.at, locale)}</small></li> })}</ol></section>}</div>
      <div className="df-free">
        {old}{kept && <SaveCard save={kept} locale={locale}><button type="button" className="df-go" onClick={() => resume(kept)}>{s('接着守', 'Back to the watch')}</button></SaveCard>}
        <RaceChoice label={s('谁来守', 'Who keeps it')} value={rules.race} side={0} locale={locale} onChoose={race => change({ race })} />
        <Choice label={s('地图', 'Map')} value={map.id} options={MAPS.map(({ id, name }) => ({ id, name: name[locale] }))} aside={<button type="button" onClick={() => change({ layout: Math.floor(Math.random() * LAYOUTS) })}><Glyph name="dice" size={15} />{s('换个地形', 'Reshuffle')}</button>} onChoose={id => change({ map: id })} />
        <Choice label={s('难度', 'Difficulty')} value={band.id} options={WATCHES.map(({ id, name }) => ({ id, name: name[locale] }))} tip={<>{WATCHES.find(o => o.id === band.id)?.tip[locale]}{s('。', '. ')}<b>{best ? s(`这一族在这档守住过 ${best.wave} 波`, `Best watch of these people here: ${best.wave} waves`) : s('这一档还没有纪录', 'No record here yet')}</b></>} onChoose={id => change({ band: id })} />
        <label className="df-choice fl-step"><span>{s('种子', 'Seed')}</span><div><input inputMode="numeric" value={rules.seed ?? ''} placeholder={s('留空就每次不同', 'Empty: other waves every time')} onChange={event => { const n = Number(event.target.value.replace(/\D/g, '').slice(0, 7)); change({ seed: n || undefined }) }} /></div><small>{s('同一个种子，每一波和每次休整都一样', 'The same seed brings the same waves and the same rests')}</small></label>
        <section className="fl-rules"><h2><Glyph name="book" size={18} />{s('怎么守', 'How it works')}</h2><ol>{RULES_OF_ENDLESS.slice(1).map(({ zh, en }) => <li key={en}>{s(zh, en)}</li>)}</ol>{!finished && <p>{s('五族战役的最后一班交完，轮值表就贴在这里：每轮五班，每班一道夜令。', 'Once the last watch of the campaign has been handed over, the night rota goes up here: five watches a round, each with a night order.')}</p>}</section>
        {kept && sure && <p className="df-note df-warned">{s('开新的一班，上面那一班就不留了。再按一次确定', 'A new watch takes the place of the one above. Press again to go ahead')}</p>}
      </div></div>
    <footer className="fl-foot"><button type="button" className={kept && !sure ? 'df-plain' : 'df-go'} disabled={saves === null} onClick={start}><Glyph name="gate" size={22} />{kept ? s('开新的一班', 'Begin a new watch') : s('开始守门', 'Begin the watch')}</button></footer></>}
  </main>
}
