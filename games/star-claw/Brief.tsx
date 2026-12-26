// The war room before a battle of the campaign: the field itself in the middle, and around it what is known.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Icon } from '../../src/web/icons'
import { raceById, unitById } from '../../src/web/minigames/star-claw/content'
import { Glyph, KIND_GLYPH, skyGlyph, siteGlyph } from '../../src/web/minigames/star-claw/glyphs'
import { getLevel, GRADES, LEVEL_COUNT, newcomers, WHOLE } from '../../src/web/minigames/star-claw/levels'
import { MAPS } from '../../src/web/minigames/star-claw/maps'
import { Pic } from '../../src/web/minigames/star-claw/panels'
import { coreModel, face, type Portraits } from '../../src/web/minigames/star-claw/portraits'
import { readSave } from '../../src/web/minigames/star-claw/save'
import { siteById } from '../../src/web/minigames/star-claw/sites'
import { skyById } from '../../src/web/minigames/star-claw/sky'
import { clock, FAMILIES } from '../../src/web/minigames/star-claw/text'
import type { SiteKind, SideSetup } from '../../src/web/minigames/star-claw/types'
import type { Locale } from '../../src/shared/types'
import { setOut } from './campaign/journey'
import { chapterOf, storyFor } from './campaign/stories'
import { fieldOf, Theatre } from './campaign/Theatre'
import { words, type PageProps } from './route'
import { NO_TIME } from './store'
import { Button, RaceMark, StarRow, TINT } from './ui'
import { useUnfinished } from './unfinished'
import './campaign.css'

/** What stands and belongs to a side before the first second. */
function Start({ side, own, locale }: { side: SideSetup; own: boolean; locale: Locale }) {
  const s = words(locale), and = s('、', ', '), { builds } = raceById.get(side.race)!, level = (n = 1) => n > 1 ? s(` ${n} 级`, ` level ${n}`) : '', count = new Map<string, number>()
  for (const { role, level: n } of side.ready ?? []) { const name = builds.find(b => b.role === role)!.name[locale] + level(n); count.set(name, (count.get(name) ?? 0) + 1) }
  const ready = [...count].map(([name, n]) => n > 1 ? `${name} ×${n}` : name).join(and), holds = side.holds?.map(({ kind, level: n }) => siteById.get(kind)!.name[locale] + level(n)).join(and)
  return <li><Glyph name={own ? 'flag' : 'swords'} size={20} /><span><b>{own ? s('我方开局', 'We start with') : s('敌方开局', 'They start with')}</b><small>
    {s(`${side.gold} 晶矿，${side.core ?? 1} 级核心`, `${side.gold} crystals, a level ${side.core ?? 1} core`)}{side.eco !== 1 && s(`，收入 ×${side.eco}`, `, income ×${side.eco}`)}
    {ready && <><br />{s('已经建好：', 'Already built: ')}<em>{ready}</em></>}{holds && <><br />{s('占着：', 'Holds: ')}<em>{holds}</em></>}</small></span></li>
}

export default function Brief({ locale, back, go, start, load, n }: PageProps & { n: number }) {
  const s = words(locale), spec = getLevel(n), { config } = spec, chapter = chapterOf(n), story = storyFor(n), best = readSave().levels[n], map = MAPS.find(m => m.id === config.map)!, sky = config.sky && skyById.get(config.sky), fresh = newcomers(spec), lesson = spec.grade === 'lesson'
  const battle = useMemo(() => fieldOf(n), [n]), room = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), list = useRef<HTMLUListElement>(null), [sheet, setSheet] = useState<Portraits | null>(null), [chosen, setChosen] = useState<SiteKind | null>(null)
  const kinds = useMemo(() => { const all = new Map<SiteKind, number>(); for (const { def } of battle.contest.sites) all.set(def.id, (all.get(def.id) ?? 0) + 1); return [...all] }, [battle])
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  // Whoever touches a place on the map finds it in the list as well.
  const choose = useCallback((kind: SiteKind | null) => { setChosen(kind); if (kind) list.current?.querySelector(`[data-kind='${kind}']`)?.scrollIntoView({ block: 'nearest' }) }, [])
  const saved = useUnfinished('level', n), begin = () => { setOut(n); start({ kind: 'level', n, seed: 1 }) }
  return <div className="sm-war" style={{ '--tint': TINT[spec.race] } as CSSProperties}>
    <Theatre battle={battle} seed={spec.seed} locale={locale} room={room} chosen={chosen} onChoose={choose} onSheet={setSheet} />
    <div className="sm-room">
      <header><button type="button" className="sl-back" onClick={back} aria-label={s('返回星图', 'Back to the chart')}><Icon name="previous" size={20} /><span>{s('星图', 'Chart')}</span></button><p><b>{chapter.name[locale]} {spec.index}/{chapter.to - chapter.from + 1}</b> · {map.name[locale]} · {GRADES[spec.grade][locale]}</p></header>
      <div className="sm-space" ref={room} />
      <div className="sm-notes">
        <div className="sm-left">
          <h1 ref={title} tabIndex={-1}>{spec.name[locale]}</h1>
          {story.before && <p className="sm-before">{story.before[locale]}</p>}<p>{spec.story[locale]}</p>
          <div className="sm-meet">{([spec.race, spec.foe] as const).map((id, side) => { const race = raceById.get(id)!; return <div key={side}><Pic sheet={sheet} id={face(side as 0 | 1, coreModel(id))} fallback="flag" /><div><h3><RaceMark race={id} size={20} />{race.name[locale]}<em>{side ? s('对手', 'enemy') : s('我方', 'us')}</em></h3><small><b>{race.gift.name[locale]}</b>{s('：', ': ')}{race.gift.tip[locale]}</small></div></div> })}</div>
          {fresh.length > 0 && <><h2>{s('这一战新开放', 'New in this battle')}</h2><ul className="sm-new">{fresh.map(def => { const unit = def.troops && unitById.get(def.troops[0].unit); return <li key={def.id}><Pic sheet={sheet} id={face(0, unit?.id ?? def.id)} fallback={KIND_GLYPH[def.kind]} /><span><b>{def.name[locale]}</b><small>{(unit ?? def).tip[locale]}</small></span></li> })}</ul></>}
        </div>
        <div className="sm-right">
          <h2>{s('侦察报告', 'What the scouts report')}</h2>
          <ul className="sm-key">
            {!lesson && <li><Glyph name="march" size={20} /><span><b>{s('敌方打法：', 'How they fight: ')}{spec.doctrine.name[locale]}</b><small>{spec.doctrine.tip[locale]}</small></span></li>}
            <Start side={config.sides[1]} own={false} locale={locale} /><Start side={config.sides[0]} own locale={locale} />
            <li><Glyph name="map" size={20} /><span><b>{map.name[locale]}</b><small>{map.tip[locale]}</small></span></li>
            <li><Glyph name={sky ? skyGlyph(sky.id) : 'stars'} size={20} /><span><b>{sky ? sky.name[locale] : s('晴空', 'Clear sky')}</b><small>{sky ? sky.tip[locale] : s('天上没有异常', 'Nothing unusual up there')}</small></span></li>
          </ul>
          {kinds.length > 0 && <><h2>{s('可以争夺的地点', 'Places to fight for')}</h2><ul ref={list}>{kinds.map(([kind, many]) => { const def = siteById.get(kind)!; return <li key={kind}><button type="button" className="sm-kind" data-kind={kind} aria-pressed={kind === chosen} onClick={() => setChosen(kind === chosen ? null : kind)}><Glyph name={siteGlyph(kind)} size={20} /><span><b>{def.name[locale]}{many > 1 && <u>×{many}</u>}<u>{FAMILIES[def.family][locale]}</u></b><small>{def.tip[locale]}{s('。', '. ')}<em>{def.gives[0][locale]}</em></small></span></button></li> })}</ul></>}
        </div>
      </div>
      <footer className="sm-foot">
        <ul className="sm-aims" aria-label={s('三颗星', 'Three stars')}>{[s('攻下敌方核心', 'Take the enemy core'), s(`自己的核心保住 ${WHOLE * 100}%`, `Keep ${WHOLE * 100}% of our core`), s(`${clock(spec.par)} 内打完`, `Finish within ${clock(spec.par)}`)].map(line => <li key={line}><Glyph name="star" size={17} />{line}</li>)}</ul>
        <p className="sm-mine">{best ? <><StarRow n={best.stars} locale={locale} />{best.seconds < NO_TIME && <> {s('最快', 'Best')} <b>{clock(best.seconds)}</b></>}</> : s('还没打过', 'Not won yet')}</p>
        <div className="sm-go"><button type="button" className="sm-turn" disabled={n <= 1} aria-label={n > 1 ? s(`上一场：${getLevel(n - 1).name.zh}`, `Previous battle: ${getLevel(n - 1).name.en}`) : s('上一场', 'Previous battle')} onClick={() => go({ page: 'brief', n: n - 1 })}><Icon name="previous" size={20} /></button>
          {saved ? <><Button kind="gold" glyph="play" onClick={() => { setOut(n); load(saved) }}>{s('接着打', 'Go on')}<small>{clock(saved.face.time)}</small></Button><Button onClick={begin}>{s('从头打', 'Start over')}</Button></> : <Button kind="gold" glyph="swords" onClick={begin}>{s('开战', 'To battle')}</Button>}
          <button type="button" className="sm-turn" disabled={n >= LEVEL_COUNT} aria-label={n < LEVEL_COUNT ? s(`下一场：${getLevel(n + 1).name.zh}`, `Next battle: ${getLevel(n + 1).name.en}`) : s('下一场', 'Next battle')} onClick={() => go({ page: 'brief', n: n + 1 })}><Icon name="next" size={20} /></button></div>
      </footer>
    </div>
  </div>
}
