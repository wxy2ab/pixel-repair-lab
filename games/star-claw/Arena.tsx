// The battle itself: the same field the mini game has, with a pause menu, saves and a chronicle around it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { Match, type MatchLink } from '../../src/web/minigames/star-claw/StarClaw'
import { dress } from '../../src/web/minigames/star-claw/sprites'
import { readSave } from '../../src/web/minigames/star-claw/save'
import { clock } from '../../src/web/minigames/star-claw/text'
import { t } from '../../src/web/minigames/star-claw/types'
import { fineScreen, qualityOf, useOptions } from './options'
import { adorn, regalia } from './regalia'
import { words } from './route'
import { SettingsForm } from './Settings'
import { rivalOf, SaveList } from './Saves'
import { listSaves, MANUAL, type Save, type Slot } from './store'
import { titleOf } from './names'
import { Ask, Button } from './ui'
import { conclude } from './afterwards'
import type { Front } from './war'
import { useGuard } from './wayback'

/** Seconds of battle between two automatic saves. */
const REST = 20
/** What became of a save: written, nothing to write, or no room for it. */
type Kept = 'kept' | 'nothing' | 'failed'
export default function Arena({ front, locale, onOver, onLeave, onAgain, onLoad, onBrief }: { front: Front; locale: Locale; onOver: (won: boolean) => void; onLeave: () => void; onAgain?: () => void; onLoad: (save: Save) => void; onBrief?: () => void }) {
  const s = words(locale), options = useOptions(), quality = useMemo(() => qualityOf(options), [options]), [kept, setKept] = useState<Kept>('nothing')
  const last = useRef(front.battle.time)
  useGuard()
  // Only what is put on before the first picture shows; changing clothes in the middle of a battle is not possible anyway.
  const [look] = useState(regalia)
  // A battle that takes the place of another one gets dressed after that one has put its clothes away.
  useEffect(() => { dress(look.paint, look.lamp); return () => dress() }, [look])
  const store = useCallback(async (slot?: Slot): Promise<Kept> => {
    last.current = front.battle.time
    const done = await front.store(slot).then((written): Kept => written ? 'kept' : 'nothing', (): Kept => 'failed')
    setKept(done); return done
  }, [front])
  useEffect(() => {
    // Between two pictures nobody notices the few milliseconds it takes.
    const id = setInterval(() => { if (!document.hidden && front.battle.time > last.current + REST) void store() }, 2000), away = () => { if (document.hidden) void store() }
    document.addEventListener('visibilitychange', away); addEventListener('pagehide', away)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', away) }
  }, [front, store])
  const link: MatchLink = {
    battle: front.battle, general: front.general, aide: front.aide, resumed: front.resumed, tip: front.tip ?? (front.order.kind === 'expedition' || front.plan.config.barren ? -1 : undefined), quality, fine: fineScreen(), calm: options.calm, beam: look.beam,
    onTip: tip => { front.tip = tip }, hear: events => front.hear(events), stepped: () => { front.stepped(); if (front.battle.winner !== null) conclude(front) }, onView: view => adorn(view, front.battle, look), onPause: () => { void store() },
    pause: resume => <PauseMenu front={front} locale={locale} kept={kept} onResume={resume} onSave={store} onAgain={onAgain} onLoad={onLoad} onBrief={onBrief} onLeave={onLeave} />,
    goal: () => <Goal front={front} locale={locale} />, finish: onOver,
  }
  return <div className="sl-arena"><Match locale={locale} link={link} spec={front.plan.spec} setup={readSave().free} seed={front.plan.battleSeed} started onStart={() => {}} onChange={() => {}} onAgain={onAgain ?? (() => {})} onSetup={() => {}} />
    {kept === 'failed' && <p className="sl-trouble" role="alert">{s('这台设备现在存不下战局，离开前请先打完。', 'This device cannot keep the battle right now. Finish it before you leave.')}</p>}</div>
}

/** What has to be done besides taking the core, and how far it is. */
function Goal({ front, locale }: { front: Front; locale: Locale }) {
  const s = words(locale), { battle } = front, { mission, colossus } = battle.config
  if (!mission && !colossus) return null
  const held = battle.contest.held(0).length, jam = colossus ? battle.contest.held(colossus.side === 0 ? 1 : 0).length : 0
  return <div className="sl-goal">
    {mission?.kind === 'last' && <p><b>{s('守住核心', 'Hold the core')}</b><span>{clock(Math.max(0, mission.seconds - battle.mission))}</span><i style={{ '--at': battle.mission / mission.seconds } as React.CSSProperties} /></p>}
    {mission?.kind === 'places' && <p><b>{s(`占住 ${mission.count} 处资源点`, `Hold ${mission.count} places`)}</b><span>{held} / {mission.count} · {clock(Math.max(0, mission.seconds - battle.mission))}</span><i style={{ '--at': battle.mission / mission.seconds } as React.CSSProperties} /></p>}
    {colossus && <p data-risk><b>{s('歼星炮充能', 'World-breaker charging')}</b><span>{jam ? s(`${jam} 处资源点在分走它的能量`, `${jam} places draw off its power`) : s('占资源点能分走它的能量', 'Places you hold draw off its power')}</span><i style={{ '--at': battle.colossus } as React.CSSProperties} /></p>}
  </div>
}

function PauseMenu({ front, locale, kept, onResume, onSave, onAgain, onLoad, onBrief, onLeave }: { front: Front; locale: Locale; kept: Kept; onResume: () => void; onSave: (slot?: Slot) => Promise<Kept>; onAgain?: () => void; onLoad: (save: Save) => void; onBrief?: () => void; onLeave: () => void }) {
  const s = words(locale), [page, setPage] = useState<'menu' | 'save' | 'load' | 'settings' | 'orders'>('menu'), [saves, setSaves] = useState<Save[]>([]), [sure, setSure] = useState<'again' | 'leave' | null>(null), [done, setDone] = useState(''), [loose] = useState(() => front.loose())
  /** Whoever leaves now loses the battle. */
  const lost = loose || kept === 'failed'
  // Nothing may be thrown away without a question: neither a battle that cannot be kept nor one that has no save of its own.
  const leave = async () => { if (sure === 'leave' || await onSave() !== 'failed' && !loose) onLeave(); else setSure('leave') }
  const warn = (save: Save) => lost ? t('现在这一局没有存下来，读取后就没了。', 'The present battle is not saved. Loading another one gives it up.') : rivalOf(save, saves)
  const look = () => { void listSaves().then(setSaves, () => {}) }
  useEffect(look, [])
  if (page === 'orders') return <div className="sl-stopped"><b>{s('已暂停', 'Paused')}</b><span>{s('仍可下令', 'Orders still work')}</span><Button kind="gold" glyph="play" onClick={onResume}>{s('继续', 'Resume')}</Button><Button onClick={() => setPage('menu')}>{s('菜单', 'Menu')}</Button></div>
  const back = <Button onClick={() => { setPage('menu'); setDone('') }}>{s('返回', 'Back')}</Button>
  return <Ask title={page === 'menu' ? s('战局暂停', 'Battle paused') : page === 'save' ? s('保存到哪一格？', 'Save where?') : page === 'load' ? s('读取存档', 'Load a battle') : s('画面与声音', 'Picture and sound')} onClose={() => { if (page === 'menu') onResume(); else setPage('menu') }}>
    {page === 'menu' && <div className="sl-pause">
      <p>{titleOf(front.order, locale)} · {clock(front.battle.time)}{loose ? s(' · 属于更早的航程，不会自动保存，也不计入远征', ' · from an earlier voyage: it does not save itself and counts for nothing there') : kept === 'kept' ? s(' · 已自动保存', ' · saved automatically') : ''}</p>
      <Button kind="gold" glyph="play" autoFocus onClick={onResume}>{s('继续战斗', 'Resume')}</Button>
      <Button glyph="flag" onClick={() => setPage('orders')}>{s('停着下令', 'Give orders while paused')}</Button>
      <div><Button onClick={() => setPage('save')}>{s('保存', 'Save')}</Button><Button onClick={() => { look(); setPage('load') }}>{s('读取', 'Load')}</Button></div>
      <Button onClick={() => setPage('settings')}>{s('画面与声音', 'Picture and sound')}</Button>
      {onBrief && <Button onClick={onBrief}>{s('回到战前简报', 'Back to the briefing')}</Button>}
      {onAgain && <Button kind={sure === 'again' ? 'risk' : 'plain'} onClick={() => { if (sure === 'again') onAgain(); else setSure('again') }}>{sure === 'again' ? s('放弃这一局？再点一次', 'Give up this battle? Press again') : s('重新开始', 'Restart')}</Button>}
      <Button glyph="dock" kind={sure === 'leave' ? 'risk' : 'plain'} onClick={() => { void leave() }}>{sure === 'leave' ? loose ? s('不存就离开？再点一次', 'Leave without saving? Press again') : s('没存上。仍要离开？再点一次', 'It could not be saved. Leave anyway? Press again') : loose ? s('返回首页', 'Go to the title') : s('保存并返回首页', 'Save and go to the title')}</Button>
    </div>}
    {page === 'save' && <><SaveList locale={locale} saves={saves} slots={MANUAL} onPick={slot => { setDone(''); void onSave(slot).then(kept => { look(); if (kept === 'kept') setDone(slot) }) }} mark={done} verb={s('存到这里', 'Save here')} />{kept === 'failed' && <p className="sl-bad" role="alert">{s('没存上，这台设备的存储空间不够，或者不允许保存。', 'It could not be saved: this device has no room left, or does not allow it.')}</p>}{back}</>}
    {page === 'load' && <><SaveList locale={locale} saves={saves} onLoad={onLoad} warn={warn} />{back}</>}
    {page === 'settings' && <><SettingsForm locale={locale} inBattle />{back}</>}
  </Ask>
}
