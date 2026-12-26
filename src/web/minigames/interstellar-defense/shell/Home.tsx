// The front page: a battle that is really being fought, the name of the game over it, and the way in. Everything on it answers at once;
// the battle comes when it is ready.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../../../icons'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../../challengeSound'
import { useSyncExternalStore } from 'react'
import { raceById } from '../content'
import { say } from '../desk'
import { Glyph, type GlyphName } from '../glyphs'
import { Picture } from '../picture'
import { cardless } from '../quality'
import type { BattleView, Insets } from '../scene/view'
import type { Session } from '../session'
import { STAR_COUNT, TASK_COUNT, taskOf } from '../tasks'
import { clock } from '../text'
import type { Desk } from './App'
import { useBattles, useMedia } from './hooks'
import { COMING, Hull } from './hull'
import { unclaimed } from './laurels'
import { Gate, Logo } from './logo'
import { mainOf, progress, watched } from './progress'
import { filmOf, openReel, REELS } from './reel'
import { standing } from './Rota'
import type { Route } from './router'
import { Seats } from './seats'

export function Home({ desk }: { desk: Desk }) {
  const { locale, onLocale, hall, still, quality, go, fight, resume } = desk, s = say(locale), saves = useBattles(), main = mainOf(saves), { stars, done, lamps, finished } = progress(), [bare, setBare] = useState(false), sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled), go1 = useRef<HTMLButtonElement>(null), front = useRef<HTMLDivElement>(null), insets = useCovered(front, bare), tight = useMedia('(max-width: 620px)')
  useEffect(() => { if (!bare) return; const key = (event: KeyboardEvent) => { if (event.key === 'Escape' || event.key === ' ' || event.key === 'Enter') { event.preventDefault(); setBare(false) } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [bare])
  // The main way in can be pressed as soon as it is known where it leads.
  const known = saves !== null
  useEffect(() => { if (known) go1.current?.focus({ preventScroll: true }) }, [known])
  const [title, sub, run]: [string, string, () => void] = (() => {
    switch (main.k) {
      case 'resume': { const { face } = main.save, { plan } = main.save.shot; return [s('继续战斗', 'Back to the battle'), `${face.task ? taskOf(face.task).name[locale] : s('自由对战', 'Free battle')} · ${raceById.get(face.races[0])!.name[locale]} · ${clock(face.seconds)}${plan.config.hold ? ' / ' + clock(plan.config.hold) : ''}`, () => resume(main.save)] }
      case 'first': return [s('开始值夜', 'Begin the watch'), s('第一座兵营', 'The first camp'), () => fight(1)]
      case 'on': return [s('继续战役', 'On with the campaign'), taskOf(main.n).name[locale], () => fight(main.n)]
      case 'polish': return [s('补齐三星', 'Earn all three stars'), taskOf(main.n).name[locale], () => fight(main.n)]
      case 'endless': return [s('无尽守门', 'Endless watch'), s('所有星星都拿到了', 'Every star has been earned'), () => go({ at: 'endless' })]
    }
  })()
  const held = watched(), files = unclaimed(), rota = finished ? standing() : null
  const entry = (route: Route, glyph: GlyphName, name: string, note: string, badge = 0) => <button type="button" onClick={() => go(route)}><Glyph name={glyph} size={22} /><span><b>{name}</b><small>{note}</small></span>{badge > 0 && <em aria-label={s(`${badge} 份奖励可领取`, `Rewards to collect: ${badge}`)}>{badge}</em>}</button>
  return <main className="interstellar fl-home" data-testid="interstellar-hall" data-bare={bare || undefined} data-finished={finished || undefined}>
    <Scene still={still} quality={quality} bare={bare} insets={insets} />
    {bare ? <button type="button" className="fl-bare" onClick={() => setBare(false)}><span>{s('点击任意处或按 Esc 返回', 'Click anywhere or press Esc to return')}</span></button> : <>
      <div className="fl-front" ref={front}>
        {hall && <a className="fl-hall" href="../../index.html#minigames/full"><Icon name="previous" size={18} />{s('返回小游戏', 'All mini games')}</a>}
        <Logo locale={locale} />
        <div className="fl-tally"><Gate lamps={lamps} open={finished} locale={locale} share={done / TASK_COUNT} />{finished ? <Seats locale={locale} still={still} /> : <p><b>{lamps.size} / 5</b><span>{s('盏灯亮着', 'lamps lit')}</span></p>}<p><b><Glyph name="star" size={17} />{stars} / {STAR_COUNT}</b><span>{s('颗星', 'stars')}</span></p></div>
        <button type="button" ref={go1} className="df-go fl-main" onClick={run} disabled={!known}><Glyph name={main.k === 'resume' ? 'march' : 'swords'} size={24} /><span><b>{title}</b><small>{sub}</small></span></button>
        <nav className="fl-ways" aria-label={s('主菜单', 'Main menu')}>
          {entry({ at: 'map' }, 'map', s('五族战役', 'Campaign'), s(`${done} / ${TASK_COUNT} 个任务`, `${done} of ${TASK_COUNT} tasks`))}
          {entry({ at: 'endless' }, 'gate', s('无尽守门', 'Endless watch'), rota ? s(`轮值第 ${rota.round} 轮，已盖 ${rota.done} 个章`, `Rota, round ${rota.round}: ${rota.done} of 5 stamped`) : held ? s(`最好成绩 ${held} 波`, `Best: ${held} waves`) : s('一波接一波，能守多久', 'Wave after wave: how long can you hold?'))}
          {entry({ at: 'free' }, 'dice', s('自由对战', 'Free battle'), s('任选两族，也能看 AI 对打', 'Any two races, or watch the AI play'))}
          {entry({ at: 'archive', shelf: 'codex' }, 'book', s('军团档案', 'Legion archive'), s('图鉴、成就、故事、战报、实验室', 'Codex, honours, stories, reports, laboratory'), files)}
        </nav>
      </div>
      <nav className="fl-tools" aria-label={s('工具', 'Tools')}>
        <button type="button" onClick={() => setBare(true)}><Glyph name="eye" size={18} /><span>{s('欣赏战斗', tight ? 'Watch' : 'Watch the battle')}</span></button>
        <button type="button" onClick={() => go({ at: 'saves' })}><Icon name="record" size={18} /><span>{s('存档', 'Saves')}</span></button>
        <button type="button" onClick={() => go({ at: 'options' })}><Icon name="settings" size={18} /><span>{s('设置', 'Settings')}</span></button>
        <button type="button" onClick={toggleChallengeSound} aria-pressed={sound} title={sound ? s('关闭声音', 'Mute') : s('打开声音', 'Sound on')} aria-label={s('声音', 'Sound')}><Icon name={sound ? 'sound' : 'mute'} size={18} /></button>
        <Full label={s('全屏', 'Full screen')} />
        <button type="button" onClick={() => onLocale(locale === 'zh' ? 'en' : 'zh')} lang={locale === 'zh' ? 'en' : 'zh'}><span>{locale === 'zh' ? 'English' : '中文'}</span></button>
      </nav></>}
  </main>
}
export function Full({ label, word }: { label: string; /** Written on the button as well. */ word?: boolean }) {
  if (!document.fullscreenEnabled) return null
  return <button type="button" title={label} aria-label={label} onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => {}) }}><Icon name="fullscreen" size={18} />{word && <span>{label}</span>}</button>
}

/** What the menu lies over: the column on the left, or everything from the name of the game down when the screen stands upright. The battle is moved into what is left. */
function useCovered(front: { current: HTMLElement | null }, bare: boolean): Insets {
  const [covered, setCovered] = useState<Insets>({ top: 0, right: 0, bottom: 0, left: 0 })
  useLayoutEffect(() => {
    const node = front.current
    if (!node) return
    const look = () => {
      const { innerWidth: w, innerHeight: h } = window, upright = w < h * .95, top = node.querySelector('.fl-logo')?.getBoundingClientRect().top ?? h * .5, right = node.getBoundingClientRect().right
      setCovered(upright ? { top: 0, right: 0, bottom: Math.round(Math.min(.62 * h, h - top)), left: 0 } : { top: 0, right: 0, bottom: 0, left: Math.round(Math.min(.46 * w, right)) })
    }
    look(); const size = new ResizeObserver(look); size.observe(node); return () => size.disconnect()
  }, [front, bare])
  return covered
}
/** The battle behind the menu. When the camera has come to the end of its way a ship passes in front of it, and behind the ship the next battle begins. */
function Scene({ still, quality, bare, insets }: { still: boolean; quality: Desk['quality']; bare: boolean; insets: Insets }) {
  const [at, setAt] = useState(0), [session, setSession] = useState<Session | null>(null), [pass, setPass] = useState<'no' | 'comes' | 'goes'>('no'), [broken, setBroken] = useState(false), [seen, setSeen] = useState(!document.hidden), [posed, setPosed] = useState(!still)
  const reel = REELS[at % REELS.length], view = useRef<BattleView | null>(null), ticks = useRef(0), wanted = useRef(true), ships = useRef(0), node = useRef<HTMLDivElement>(null)
  /** The next battle is taken off the shelf, once, while this one still goes on. */
  const coming = useRef<Promise<Session | null> | null>(null), asked = useRef(-1)
  useEffect(() => { wanted.current = true; const look = () => setSeen(!document.hidden); document.addEventListener('visibilitychange', look); return () => { wanted.current = false; document.removeEventListener('visibilitychange', look) } }, [])
  useEffect(() => { let gone = false; void openReel(REELS[0], () => !gone).then(made => { if (!gone && made) setSession(made) }, () => setBroken(true)); return () => { gone = true } }, [])
  useEffect(() => { if (view.current) view.current.bare = bare }, [bare])
  const step = () => {
    if (!session) return false
    session.step()
    // Whoever does not want anything to move gets one good moment; how the battle gets there is not shown.
    if (still) { if (!posed && session.battle.time >= reel.still) setPosed(true); return !posed }
    const left = reel.till - session.battle.time
    if (left < 4 && asked.current !== at) { asked.current = at; coming.current = openReel(REELS[(at + 1) % REELS.length], () => wanted.current) }
    if (left < COMING && pass === 'no' && coming.current) { ships.current++; setPass('comes') }
    return !session.over
  }
  const covered = () => { void coming.current?.then(made => { coming.current = null; if (!wanted.current) return; if (made) { setAt(at + 1); setSession(made) } else setPass('goes') }, () => setPass('goes')) }
  // Without a graphics card a battle behind a menu would only be in the way of the menu.
  if (broken || cardless()) return <div className="fl-scene" data-flat aria-hidden="true" />
  return <div ref={node} className="fl-scene" aria-hidden="true" data-posing={(still && !posed) || undefined} data-behind={pass !== 'no' || undefined}>
    {session && <Picture key={'battle-' + at} session={session} quality={quality} calm={still} moving={seen && (!still || !posed)} speed={still ? 3 : 1} insets={insets} step={step} onBroken={() => setBroken(true)}
      onOpen={made => { view.current = made; ticks.current = 0; made.bare = bare; made.pilot.film = filmOf(reel, session.battle); Object.assign(node.current ?? {}, { view: made, session }); return () => { view.current = null } }}
      onTick={() => { if (pass === 'comes' && !coming.current && ++ticks.current > 2) setPass('goes') }} />}
    {pass !== 'no' && <Hull key={'ship-' + ships.current} going={pass === 'goes'} onCovered={covered} onLate={() => setPass('goes')} onGone={() => setPass('no')} />}
  </div>
}
