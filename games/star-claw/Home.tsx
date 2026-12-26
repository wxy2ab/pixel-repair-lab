// The title screen: a battle, and a narrow menu in front of it.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../src/web/challengeSound'
import { Icon } from '../../src/web/icons'
import { useAwake } from '../../src/web/minigames/star-claw/awake'
import { Glyph } from '../../src/web/minigames/star-claw/glyphs'
import { getLevel, LESSONS, LEVEL_COUNT } from '../../src/web/minigames/star-claw/levels'
import { raceById } from '../../src/web/minigames/star-claw/content'
import { readSave } from '../../src/web/minigames/star-claw/save'
import { clock } from '../../src/web/minigames/star-claw/text'
import { belongs, reached, under } from './expedition/run'
import { Insignia } from './honours/Insignia'
import { titleOf } from './names'
import { fineScreen, qualityOf, setOptions, sideways, useOptions } from './options'
import poster from './scenes/poster.jpg'
import { words, type PageProps, type Route } from './route'
import { Showreel } from './showreel'
import type { Save } from './store'
import { Title } from './Title'
import { useDeeper } from './wayback'

const fromHall = new URLSearchParams(location.search).get('from') === 'minigames'
export const toggleFullscreen = () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}) }
/** Whether the game fills the screen right now. */
export const useFull = () => useSyncExternalStore(call => { document.addEventListener('fullscreenchange', call); return () => document.removeEventListener('fullscreenchange', call) }, () => !!document.fullscreenElement)
export const useSound = () => useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled)
/** The battle to play next: the first one of the lessons and the campaigns that has not been won. */
export function upcoming() { const { levels } = readSave(); for (let n = 1; n <= LEVEL_COUNT; n++) if (!levels[n]) return n; return null }

export default function Home({ locale, go, load, saves, badge, honour }: PageProps & { saves: readonly Save[]; /** Rewards that wait to be fetched. */ badge?: number; honour?: string }) {
  const s = words(locale), options = useOptions(), sound = useSound(), box = useRef<HTMLDivElement>(null), menu = useRef<HTMLElement>(null), reel = useRef<Showreel | null>(null)
  const [scene, setScene] = useState<number | null>(null), [bare, setBare] = useState(false), [failed, setFailed] = useState(false)
  const moving = !options.calm && !options.still, voyage = under(), next = upcoming(), stars = Object.values(readSave().levels).reduce((sum, { stars }) => sum + stars, 0), fresh = !stars && !saves.length && !voyage
  // Only what broke off in the middle is gone on with. A save by hand is for going back, and the battle of a voyage that is over leads nowhere.
  const latest = saves.find(save => save.slot.startsWith('auto') && (save.slot !== 'auto:expedition' || !!voyage && belongs(voyage.run, save)))
  // Whatever was touched last goes first: a battle in the middle, or a voyage between two of them.
  const sail = voyage && (!latest || voyage.at > latest.at) ? voyage.run : null, stops = voyage && `${reached(voyage.run)} / ${voyage.run.route.columns}`
  const hidden = useRef(false), first = useRef(options)
  useDeeper(bare); useAwake(bare)
  useEffect(() => {
    if (!moving) return
    const { current: look } = first
    let made: Showreel
    try { made = new Showreel(box.current!, { quality: qualityOf(look), fine: fineScreen(), sound: look.overture, covered: () => hidden.current ? { left: 0, bottom: 0 } : sideways() ? { left: Math.min(.34, 440 / innerWidth), bottom: 0 } : { left: 0, bottom: .42 } }) } catch { setFailed(true); return }
    made.onScene = setScene; made.onError = () => { setFailed(true); setScene(null) }
    reel.current = made
    return () => { made.dispose(); reel.current = null; setScene(null) }
  }, [moving])
  useEffect(() => { reel.current?.setSound(options.overture); reel.current?.tune(qualityOf(options)) }, [options])
  useEffect(() => { hidden.current = bare; reel.current?.fit(); if (!bare) return; const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); setBare(false) } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key) }, [bare])
  const spec = scene ? getLevel(scene) : null, playing = scene !== null
  const item = (route: Route, zh: string, en: string, note?: string, mark?: number) => <button type="button" onClick={() => go(route)}><b>{s(zh, en)}</b>{note && <small>{note}</small>}{!!mark && <em>{mark}</em>}</button>
  return <div className="sl-home" data-bare={bare || undefined} onClick={bare ? () => setBare(false) : undefined}>
    <div className="sl-reel" ref={box} data-on={playing || undefined} aria-hidden="true" />
    <img className="sl-poster" src={poster} alt="" data-off={moving && playing || undefined} data-dark={moving && !playing && reel.current?.seen ? true : undefined} />
    <div className="sl-shade" aria-hidden="true" />
    <aside className="sl-bar" hidden={bare}>
      {fromHall && <a href="../../index.html#minigames/full"><Icon name="previous" size={18} />{s('返回小游戏', 'Mini games')}</a>}<span />
      <button type="button" aria-pressed={sound} aria-label={s('声音', 'Sound')} onClick={toggleChallengeSound}><Icon name={sound ? 'sound' : 'mute'} size={20} /></button>
      <button type="button" aria-label={s('切换到英文', 'Switch to Chinese')} onClick={() => setOptions({ locale: locale === 'zh' ? 'en' : 'zh' })}>{locale === 'zh' ? 'EN' : '中'}</button>
      <button type="button" aria-label={s('设置', 'Settings')} onClick={() => go({ page: 'settings' })}><Icon name="settings" size={20} /></button>
      {document.fullscreenEnabled && <button type="button" aria-label={s('全屏', 'Full screen')} onClick={toggleFullscreen}><Icon name="fullscreen" size={20} /></button>}
    </aside>
    <section className="sl-front" ref={menu} hidden={bare}>
      <Title locale={locale} />
      <div className="sl-honour"><Insignia locale={locale} size={44} />{honour && <p>{honour}</p>}</div>
      <nav aria-label={s('主菜单', 'Main menu')}>
        {sail ? <button type="button" className="sl-first" onClick={() => go({ page: 'expedition' })}><Glyph name="play" size={22} /><span><b>{s('继续游戏', 'Continue')}</b><small>{s('星际远征', 'Expedition')} · {raceById.get(sail.race)!.name[locale]} · {s(`已过 ${stops} 站`, `${stops} stops`)} · {s('核心', 'core')} {Math.round(sail.wear * 100)}%</small></span></button>
          : latest ? <button type="button" className="sl-first" onClick={() => load(latest)}><Glyph name="play" size={22} /><span><b>{s('继续游戏', 'Continue')}</b><small>{latest.order.kind === 'expedition' && s('星际远征', 'Expedition') + ' · '}{titleOf(latest.order, locale)} · {clock(latest.face.time)} · {s('核心', 'core')} {Math.round(latest.face.cores[0] * 100)}%</small></span></button>
          : <button type="button" className="sl-first" onClick={() => go(next ? { page: 'brief', n: next } : { page: 'campaign' })}><Glyph name="play" size={22} /><span><b>{fresh ? s('开始游戏', 'Start') : s('继续游戏', 'Continue')}</b><small>{!next ? s('五族战役已全部完成', 'All campaigns won') : fresh ? s('从新兵训练开始，约三分钟', 'Begins with recruit training, about three minutes') : s(next <= LESSONS ? '新兵训练' : '下一场', next <= LESSONS ? 'Recruit training' : 'Next') + ' · ' + getLevel(next).name[locale]}</small></span></button>}
        {item({ page: 'campaign' }, '五族战役', 'Campaigns', stars ? `${stars} / ${LEVEL_COUNT * 3}` : undefined)}{item({ page: 'expedition' }, '星际远征', 'Expedition', stops ? s(stops + ' 站', stops) : undefined)}{item({ page: 'free' }, '自由对战', 'Free battle')}{item({ page: 'watch' }, 'AI 观战', 'Watch the AI')}
        {item({ page: 'codex' }, '军团图鉴', 'Legion codex')}{item({ page: 'honours' }, '成就档案', 'Achievements', undefined, badge)}{item({ page: 'saves' }, '存档与战报', 'Saves and reports')}{item({ page: 'settings' }, '设置', 'Settings')}
      </nav>
    </section>
    <footer className="sl-foot">{!bare && spec && <p key={scene}><b>{spec.name[locale]}</b>{s('正在进行的真实对战', 'A real battle, going on right now')}</p>}
      {moving && !failed && !bare && <button type="button" onClick={() => setBare(true)}><Glyph name="eye" size={18} />{s('欣赏战斗', 'Watch the battle')}</button>}{bare && <p className="sl-hint">{s('点一下或按 Esc 回到菜单', 'Tap or press Esc for the menu')}</p>}</footer>
  </div>
}
