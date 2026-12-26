// The cards that lie over a battle: before it begins, while it is held, and when it is over. The last one is a report: how long the
// odds were, what the finest deed was, and what the formations did.
import type { ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import type { Quality } from '../interstellar-defense/scene/stage'
import { Emblem, Face, Stars, tinted, type Say } from './bits'
import type { Battle } from './engine'
import { Glyph, type GlyphName } from './icons'
import type { Lesson } from './lessons'
import { FIELDS, TIERS, headcount, lasts, type LevelDef } from './levels'
import { clock, placeOf } from './look'
import type { Best } from './save'
import { COUNTER, DEEDS, FINGERS, HOW, KEYS, SAY, TEXT } from './text'
import type { FoeKind, Text } from './types'
import { UNITS } from './units'
import { remedies, worst } from './verdict'

const Fact = ({ name, icon, children }: { name: string; icon?: GlyphName; children: ReactNode }) => <div><dt>{icon && <Glyph name={icon} size={16} />}{name}</dt><dd>{children}</dd></div>
export function Help({ L, open = false }: { L: Say; open?: boolean }) {
  return <details className="kg-help" open={open}><summary><Glyph name="help" size={16} />{L(TEXT.how)}</summary>
    <ul>{HOW.map(t => <li key={t.zh}>{L(t)}</li>)}<li className="kg-fingers">{L(FINGERS)}</li></ul>
    <dl>{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{L(t)}</dd></div>)}</dl></details>
}
export function StartSheet({ def, level, lesson, record, field, wave, resumed, roster, note, L, onField, onBegin, onRestart, onAsk, onLeave }: {
  def: LevelDef; level?: number; lesson: Lesson | null; record?: Best; field: number; wave: number; resumed: boolean; roster: readonly FoeKind[]; note?: string; L: Say
  onField(f: number): void; onBegin(): void; onRestart(): void; onAsk(kind: FoeKind): void; onLeave?: () => void
}) {
  const total = def.waves.length
  return <>
    <small className="kg-brow">{level ? `${L(SAY.level(level))} · ${L(TIERS[def.tier].name)}` : L(TEXT.free)}</small>
    <h2>{L(def.title)}</h2>
    {lesson ? <p className="kg-lead">{L(lesson.aim)}</p> : def.endless ? <p className="kg-lead">{L(TEXT.freeAbout)}</p> : null}
    {!level && <label className="kg-pick">{L(TEXT.pick)}<select value={field} onChange={e => onField(Number(e.target.value))}>{FIELDS.map((f, i) => <option key={f.zh} value={i + 1}>{L(f)}</option>)}</select></label>}
    <dl className="kg-brief">
      {!def.endless && <Fact icon="clock" name={L(TEXT.time)}>{L(TEXT.about)} {def.tier ? TIERS[def.tier].minutes : Math.round(lasts(def) / 60)} {L(TEXT.minutes)}</Fact>}
      {!def.endless && <Fact icon="horde" name={L(TEXT.foes)}>{headcount(def).toLocaleString('en')}</Fact>}
      {!def.endless && <Fact icon="flag" name={L(TEXT.wave)}>{total}</Fact>}
      <Fact icon="star" name={L(TEXT.best)}>{def.endless ? (record ? L(SAY.wave(record.wave)) : '—') : <Stars n={record?.stars ?? 0} />}</Fact>
    </dl>
    <div className="kg-roster" aria-label={L(TEXT.roster)}>{roster.map(k => <button key={k} type="button" title={`${L(UNITS[k].name)} · ${L(COUNTER[k])}`} aria-label={L(UNITS[k].name)} onClick={() => onAsk(k)}><Face name={k} /></button>)}</div>
    {note && <p className="kg-note" role="status">{note}</p>}
    <div className="kg-choices"><button type="button" className="kg-main" data-act="begin" onClick={onBegin}><Glyph name="arms" size={20} />{L(resumed ? SAY.goOn(wave, def.endless ? null : total) : TEXT.begin)}</button>
      {resumed && <button type="button" data-act="restart" onClick={onRestart}>{L(TEXT.again)}</button>}
      {onLeave && <button type="button" data-act="leave" onClick={onLeave}>{L(TEXT.hallBack)}</button>}</div>
    <Help L={L} />
  </>
}
export function PauseSheet({ def, locale, quality, L, onResume, onRestart, onQuality, onLeave }: { def: LevelDef; locale: Locale; quality: Quality; L: Say; onResume(): void; onRestart(): void; onQuality(q: Quality): void; onLeave?: () => void }) {
  return <>
    <small className="kg-brow">{L(def.title)}</small><h2>{L(TEXT.paused)}</h2>
    <div className="kg-choices"><button type="button" className="kg-main" data-act="resume" onClick={onResume}><Glyph name="play" size={18} fill />{L(TEXT.resume)}</button>
      <button type="button" data-act="restart" onClick={onRestart}>{L(TEXT.again)}</button>
      {onLeave && <button type="button" data-act="leave" onClick={onLeave}>{L(TEXT.hallBack)}</button>}
      <ChallengeSoundControl locale={locale} className="kg-sound" label={L(TEXT.sound)} /></div>
    <div className="kg-quality"><span>{L(TEXT.quality)}</span><div role="radiogroup" aria-label={L(TEXT.quality)}>{TEXT.qualities.map((t, i) => <button key={t.zh} type="button" role="radio" data-quality={i} aria-checked={i === quality} onClick={() => onQuality(i as Quality)}>{L(t)}</button>)}</div><small>{L(TEXT.restarts)}</small></div>
    <Help L={L} open />
  </>
}
/** How it ended, and why. */
export function EndSheet({ battle: b, def, won, best, next, last, zh, L, onNext, onRestart, onLeave }: {
  battle: Battle; def: LevelDef; won: boolean; best: boolean; zh: boolean; L: Say; /** Whether another battle follows, and whether this was the last of them all. */ next: boolean; last: boolean; onNext?: () => void; onRestart(): void; onLeave?: () => void
}) {
  const { tally: t } = b, total = def.waves.length, leaks = won ? undefined : worst(b), tips = won ? [] : remedies(b), n = (v: number) => v.toLocaleString('en'), rifts = won ? t.rifts : []
  const breach = !won && b.roads.length + b.sides.length > 1 ? Object.entries(t.breaches).sort((p, q) => q[1] - p[1])[0] : undefined
  const feats: [GlyphName, Text, number, string][] = [['wedge', TEXT.split, t.splits, '#ff9a52'], ['snake', TEXT.rings, t.shut, '#6fc3a4'], ['rout', TEXT.routed, t.routed, '#e0a84e'], ['leader', TEXT.yielded, t.yielded, '#d9d2bd'], ['chain', TEXT.longest, t.chain, '#f0c667'], ['rope', TEXT.felled, t.felled, '#dcb878'], ['trio', TEXT.openings, t.crits, '#c4b2ef']]
  // There is room for six: the last one with nothing to tell steps aside.
  const idle = feats.filter(f => !f[2]).at(-1) ?? feats[feats.length - 1]
  const odds = t.odds >= 1.5
  return <>
    <small className="kg-brow">{L(def.title)}</small><h2 data-tone={won ? 'won' : 'lost'}>{L(won ? TEXT.won : def.endless ? TEXT.endlessOver : TEXT.lost)}</h2>
    {won && !def.endless && <Stars n={b.stars} big />}
    {def.endless && best && <p className="kg-lead">{L(TEXT.best)} · {L(SAY.wave(b.wave))}</p>}
    {won && !def.endless && b.stars === 3 && <p className="kg-lead">{L(TEXT.wholeCore)}</p>}
    <section className="kg-report" aria-label={L(TEXT.report)}><h3>{L(TEXT.report)}</h3>
      {(odds || t.finest) && <div className="kg-fame">{odds && <p><small>{L(TEXT.odds)}</small><strong>{L(SAY.odds(t.odds))}</strong></p>}{t.finest && <p data-deed={t.finest.kind}><small>{L(TEXT.finest)}</small><strong>{L(DEEDS[t.finest.kind])} · {t.finest.ours} : {t.finest.foes}</strong><span>{L(SAY.finest(t.finest.kind, t.finest.ours, t.finest.foes, t.finest.wave))}</span></p>}</div>}
      <ul className="kg-deeds">{feats.filter(f => f !== idle).map(([icon, name, v, tint]) => <li key={name.zh} data-none={!v || undefined} style={tinted(tint)}><Glyph name={icon} size={24} /><b>{n(v)}</b><small>{L(name)}</small></li>)}</ul>
      <dl className="kg-brief">
        {!won && <Fact name={L(TEXT.heldTo)}>{b.wave}{def.endless ? '' : ` / ${total}`}</Fact>}
        <Fact name={L(TEXT.slain)}>{n(t.slain)}</Fact>
        <Fact name={L(TEXT.slainBy)}>{n(t.byTroops)} / {n(t.byTowers)}</Fact>
        <Fact name={L(TEXT.trained)}>{n(t.trained)}</Fact>
        <Fact name={L(TEXT.peak)}>{n(t.most)}</Fact>
        <Fact name={L(TEXT.time)}>{clock(b.clock)}</Fact>
      </dl></section>
    {leaks && <div className="kg-tip" data-testid="kg-verdict"><Face name={leaks[0]} /><p><strong>{L(UNITS[leaks[0]].name)} ×{leaks[1]} · {L(TEXT.snapped)}</strong>{breach && L(SAY.breach(placeOf(b, Number(breach[0])), breach[1]))}{L(COUNTER[leaks[0]])}</p></div>}
    {tips.length > 0 && <div className="kg-tip"><Emblem name="help" /><p><strong>{L(TEXT.tip)}</strong>{tips.map(L).join(zh ? '' : ' ')}</p></div>}
    {rifts.length > 0 && <div className="kg-tip"><Face name={rifts[rifts.length - 1].kind} /><p><strong>{L(SAY.cracks(rifts.map(o => ({ wave: o.wave, name: UNITS[o.kind].name }))))}</strong>{L(COUNTER[rifts[rifts.length - 1].kind])}</p></div>}
    <div className="kg-choices">{won && onNext && <button type="button" className="kg-main" data-act="next" onClick={onNext}>{L(next ? TEXT.next : last ? TEXT.hallBack : TEXT.all)}</button>}
      <button type="button" className={won && onNext ? '' : 'kg-main'} data-act="restart" onClick={onRestart}>{L(TEXT.replay)}</button>
      {onLeave && !(won && onNext && last) && <button type="button" data-act="leave" onClick={onLeave}>{L(TEXT.hallBack)}</button>}</div>
  </>
}
