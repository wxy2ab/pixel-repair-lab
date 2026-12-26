// The menu of a battle that rests: what it is about, what has been said, where to keep it, how it looks and sounds, and the ways out.
import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../challengeSound'
import { Icon } from '../../icons'
import type { Locale } from '../../../shared/types'
import { isPractice } from './conclude'
import { say } from './desk'
import { Glyph, type GlyphName } from './glyphs'
import { Aim, goalsOf } from './mission'
import { QUALITIES } from './quality'
import { shiftOf } from './rota'
import type { Quality } from './scene/stage'
import type { Session } from './session'
import { play } from './signs'
import { useBattles } from './shell/hooks'
import { nameOf, slotName } from './shell/Saves'
import { when } from './shell/parts'
import { lasting, MANUAL, options, type Slot } from './store'
import { RadioLog } from './talk'
import { taskOf } from './tasks'
import { clock, folds } from './text'
import { volumes } from './tunes'

type Tab = 'task' | 'keep' | 'radio' | 'look'
export interface MenuProps {
  session: Session; locale: Locale; quality: Quality
  /** Whether battles can be kept here for later: not in the gallery of the repair station, where nothing could load them again. */
  slots: boolean
  onQuality: (quality: Quality) => void
  onKeep: (slot: Slot) => Promise<boolean>
  onResume: () => void; onAgain: () => void; onSetup?: () => void
  /** Away from here, once the battle has been put away. Says no when that did not work. */
  onLeave?: () => Promise<boolean>
  /** Ends a watch at the gate here and now, with everything it has brought. */
  onHandOver?: () => void
}
export function BattleMenu({ session, locale, quality, slots, onQuality, onKeep, onResume, onAgain, onSetup, onLeave, onHandOver }: MenuProps) {
  const s = say(locale), { battle, plan, radio } = session, box = useRef<HTMLDialogElement>(null), [tab, setTab] = useState<Tab>('task'), [sure, setSure] = useState<string | null>(null), [word, setWord] = useState(''), [busy, setBusy] = useState(false), saves = useBattles(), [, again] = useReducer((n: number) => n + 1, 0)
  const sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled), { music, effects, calls } = options.read(), task = plan.task ? taskOf(plan.task) : null, shift = plan.endless ? shiftOf(plan.endless) : null, begun = battle.ticks > 0, kept = begun && !isPractice(session) && plan.purpose !== 'watch'
  useEffect(() => { const node = box.current; node?.showModal(); return () => node?.close() }, [])
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(null), 4000); return () => clearTimeout(id) }, [sure])
  /** Whatever costs something asks once more. */
  const risky = (id: string, label: string, question: string, go: () => void, glyph: GlyphName) => <button type="button" className="df-plain" disabled={busy} data-sure={sure === id || undefined} onClick={() => { if (sure === id || !begun) go(); else setSure(id) }}><Glyph name={glyph} size={18} />{sure === id ? question : label}</button>
  const away = async () => { setBusy(true); const done = await onLeave!(); if (done) return; setBusy(false); setSure('lost'); setWord(s('这台设备没有存下这一局。再点一次就直接离开，这一局不会保留', 'This device could not store the battle. Press again to leave without keeping it')) }
  const keep = async (slot: Slot) => { const there = saves?.find(o => o.slot === slot); if (there && sure !== slot) { setSure(slot); return } setSure(null); setBusy(true); const done = await onKeep(slot); setBusy(false); play(done ? 'saved' : 'error'); setWord(done ? s(`存进${slotName(slot, 'zh')} 了`, `Saved in ${slotName(slot, 'en').toLowerCase()}`) : s('没能存下。空间可能满了，可以到「存档」页导出或删掉旧的', 'It could not be stored. The device may be full: export or delete older ones on the page “Saves”')) }
  const tabs: [Tab, string, GlyphName][] = [['task', s('任务', 'Task'), 'flag'], ...slots && kept ? [['keep', s('存档', 'Save'), 'hourglass'] as [Tab, string, GlyphName]] : [], ...radio.heard.length || task ? [['radio', s('通讯记录', 'Radio log'), 'radar'] as [Tab, string, GlyphName]] : [], ['look', s('声音与画面', 'Sound and picture'), 'eye']]
  const slide = (label: string, value: number, turn: (value: number) => void) => <label className="fl-slide"><b>{label}</b><input type="range" min="0" max="100" value={Math.round(value * 100)} disabled={!sound} onChange={event => { turn(Number(event.target.value) / 100); again() }} /><output>{Math.round(value * 100)}</output></label>
  return <dialog ref={box} className="df-menu" data-sign="usual" aria-label={s('已暂停', 'Paused')} onCancel={event => { event.preventDefault(); onResume() }} onKeyDown={event => event.stopPropagation()}>
    <div className="df-menu-way"><p><small>{s('已暂停', 'Paused')}{begun && ' · ' + clock(battle.time)}</small><b>{task ? task.name[locale] : shift ? s(`轮值第 ${shift.round} 轮`, `Night rota, round ${shift.round}`) : plan.endless ? s('无尽守门', 'Endless watch') : s('自由对战', 'Free battle')}</b></p>
      <button type="button" className="df-go" autoFocus onClick={onResume}><Glyph name="play" size={20} />{s('继续', 'Resume')}</button>
      {onHandOver && risky('over', s('交班，结算这一班', 'Hand over and finish this watch'), s('这一班就到这里？再点一次', 'End this watch here? Press again'), onHandOver, 'gate')}
      {risky('again', s('重新开始', 'Restart'), s('放弃这一局？再点一次', 'Give up this battle? Press again'), onAgain, 'swap')}
      {onSetup && risky('setup', s('更换设置', 'Change settings'), s('放弃这一局？再点一次', 'Give up this battle? Press again'), onSetup, 'dice')}
      {onLeave && (kept ? <button type="button" className="df-plain" disabled={busy} data-sure={sure === 'lost' || undefined} onClick={() => void away()}><Glyph name="map" size={18} />{s('保存并返回', 'Save and leave')}</button> : risky('leave', s('离开', 'Leave'), s('这一局不会保留。再点一次', 'It will not be saved. Press again'), () => void away(), 'map'))}
      {word && <p className="df-note" role="status">{word}</p>}
      {kept && !word && <p className="df-note">{!lasting() ? s('这台设备现在存不下进度，关掉页面就没了。可以到「存档」页导出一份', 'This device cannot store your progress right now: it is lost when the page is closed. You can export it on the page “Saves”') : s('离开时自动存好，回来接着打', 'Saved when you leave. Pick it up again any time')}</p>}</div>
    <div className="df-menu-page"><div className="fl-tabs" role="tablist">{tabs.map(([id, name, glyph]) => <button type="button" role="tab" key={id} aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}><Glyph name={glyph} size={17} />{name}</button>)}</div>
      {tab === 'task' && <div className="df-menu-task">{task && <p>{folds(task.story[locale])}</p>}{shift && <p><b>{shift.order.name[locale]}</b>{s('。', '. ')}{folds(shift.order.note[locale])}{s(`守住 ${shift.goal} 波盖章。`, ` Hold ${shift.goal} waves for the stamp.`)}</p>}<div>{goalsOf(session).map((goal, k) => <Aim key={k} goal={goal} locale={locale} />)}</div>
        {task && <p className="df-note">{s('三颗星：', 'Three stars: ')}{folds(task.goal[locale])}{s('；核心保住 70%；', '; keep 70% of the core; ')}{folds(task.third[locale])}</p>}{!session.counts ? <p className="df-note df-warned">{s('这一局不计成绩：不记星，不算成就', 'This battle does not count: no stars, no honours')}</p> : session.chest && <p className="df-note df-warned">{task ? s('这一局开过藏宝：星星照记，这一局打出来的成就和最快时间不算', 'You have opened the chest: the stars count, but not the honours and the time of this battle') : s('这一局开过藏宝：不算成就，也不记纪录', 'You have opened the chest: no honours and no records')}</p>}</div>}
      {tab === 'keep' && <ul className="df-slots">{MANUAL.map(slot => { const save = saves?.find(o => o.slot === slot); return <li key={slot}><span><b>{slotName(slot, locale)}</b><small>{save ? `${nameOf(save, locale)} · ${clock(save.face.seconds)} · ${when(save.at, locale)}` : s('空的', 'Empty')}</small></span><button type="button" className="df-plain" disabled={busy || saves === null} data-sure={sure === slot || undefined} onClick={() => void keep(slot)}>{sure === slot ? s('覆盖？再点一次', 'Replace? Press again') : s('存到这里', 'Save here')}</button></li> })}</ul>}
      {tab === 'radio' && <RadioLog session={session} locale={locale} />}
      {tab === 'look' && <div className="df-menu-look"><button type="button" className="fl-switch" role="switch" aria-checked={sound} onClick={toggleChallengeSound}><span><b>{s('全部声音', 'All sound')}</b></span><i aria-hidden="true" /></button>
        {slide(s('音乐', 'Music'), music, value => { options.write({ music: value }); volumes() })}{slide(s('音效', 'Effects'), effects, value => { options.write({ effects: value }); volumes() })}
        <button type="button" className="fl-switch" role="switch" aria-checked={calls} onClick={() => { options.write({ calls: !calls }); again() }}><span><b>{s('战斗中的通讯', 'Radio during battles')}</b></span><i aria-hidden="true" /></button>
        <div className="df-choice" role="group" aria-label={s('画质', 'Quality')}><span>{s('画质', 'Quality')}</span><div>{QUALITIES.map(({ name }, k) => <button type="button" key={k} aria-pressed={quality === k} onClick={() => onQuality(k as Quality)}>{name[locale]}</button>)}</div><small>{QUALITIES[quality].tip[locale]}</small></div>
        {document.fullscreenEnabled && <button type="button" className="df-plain" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => {}) }}><Icon name="fullscreen" size={18} />{s('全屏', 'Full screen')}</button>}</div>}</div>
  </dialog>
}
