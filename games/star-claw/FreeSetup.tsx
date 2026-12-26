import { useState } from 'react'
import { BANDS } from '../../src/web/minigames/star-claw/bands'
import { DOCTRINES } from '../../src/web/minigames/star-claw/commander'
import { raceById } from '../../src/web/minigames/star-claw/content'
import { Glyph, skyGlyph } from '../../src/web/minigames/star-claw/glyphs'
import { LAYOUTS, MAPS } from '../../src/web/minigames/star-claw/maps'
import { Terrain } from '../../src/web/minigames/star-claw/panels'
import { readSave, writeSave } from '../../src/web/minigames/star-claw/save'
import { BURNING, SKIES, STORM } from '../../src/web/minigames/star-claw/sky'
import { clock } from '../../src/web/minigames/star-claw/text'
import type { RaceId } from '../../src/web/minigames/star-claw/types'
import type { Locale } from '../../src/shared/types'
import { words, type PageProps } from './route'
import { part } from './store'
import { Button, Choice, Page, Panel, RaceMark, Switch } from './ui'
import { titleOf } from './names'
import { useUnfinished } from './unfinished'
import { anyRules, newSeed, plainRules, PURSES, RACE_IDS, standard, type Rules } from './war'

/** The rules of the last free battle, and the seed that made its field. */
export const lastRules = part<{ rules: Rules; seed: number; fixed: boolean }>('rules', () => ({ rules: plainRules(), seed: newSeed(), fixed: false }))

export function RacePick({ label, value, onChange, locale }: { label: string; value: RaceId; onChange: (race: RaceId) => void; locale: Locale }) {
  const { gift } = raceById.get(value)!
  return <div className="sl-races" role="group" aria-label={label}><span>{label}</span><div>{RACE_IDS.map(id => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}><RaceMark race={id} size={30} /><b>{raceById.get(id)!.name[locale]}</b></button>)}</div><small><b>{gift.name[locale]}</b> {gift.tip[locale]}</small></div>
}
/** The field: which land, and which of its layouts. */
export function LandPick({ rules, onChange, locale }: { rules: Pick<Rules, 'map' | 'layout'>; onChange: (change: Pick<Rules, 'map' | 'layout'>) => void; locale: Locale }) {
  const s = words(locale), map = MAPS.find(m => m.id === rules.map) ?? MAPS[0], turn = (by: number) => onChange({ map: map.id, layout: (rules.layout + by + LAYOUTS) % LAYOUTS })
  return <div className="sl-lands" role="group" aria-label={s('地图', 'Map')}><div className="sl-land"><Terrain map={map.id} layout={rules.layout} /><p><button type="button" aria-label={s('上一种布局', 'Previous layout')} onClick={() => turn(-1)}>‹</button><b>{s(`布局 ${rules.layout + 1} / ${LAYOUTS}`, `Layout ${rules.layout + 1} of ${LAYOUTS}`)}</b><button type="button" aria-label={s('下一种布局', 'Next layout')} onClick={() => turn(1)}>›</button></p></div>
    <div><div className="sl-landlist">{MAPS.map(({ id, name }) => <button type="button" key={id} aria-pressed={id === map.id} onClick={() => onChange({ map: id, layout: rules.layout })}>{name[locale]}</button>)}</div><small>{map.tip[locale]}</small></div></div>
}
export default function FreeSetup({ locale, back, start, load }: PageProps) {
  const s = words(locale), saved = useUnfinished('free'), [state, setState] = useState(lastRules.read), { rules, seed, fixed } = state, set = (change: Partial<Rules>) => setState(lastRules.write({ rules: { ...rules, ...change } })), band = BANDS.find(b => b.id === rules.band) ?? BANDS[0], best = readSave().best[band.id]
  const doctrine = DOCTRINES.find(d => d.id === rules.doctrine), sky = SKIES.find(o => o.id === rules.sky)
  const fight = (rules: Rules) => {
    const next = fixed ? seed : newSeed()
    lastRules.write({ rules, seed: next }); writeSave({ free: { race: rules.race, foe: rules.foe, map: rules.map, band: rules.band } }); start({ kind: 'free', rules, seed: next })
  }
  return <Page title={s('自由对战', 'Free battle')} locale={locale} onBack={back} wide tools={<Button glyph="dice" onClick={() => { const any = anyRules(rules.band); setState(lastRules.write({ rules: any })) }}>{s('随机一局', 'Surprise me')}</Button>}>
    {saved && <div className="sl-again"><p>{s('没打完的一局：', 'Unfinished: ')}<b>{titleOf(saved.order, locale)}</b> · {clock(saved.face.time)}</p><Button glyph="play" onClick={() => load(saved)}>{s('接着打', 'Go on')}</Button></div>}
    <div className="sl-setup"><Panel><div className="sl-versus"><RacePick label={s('你的种族', 'Your race')} value={rules.race} onChange={race => set({ race })} locale={locale} /><RacePick label={s('对手种族', 'Enemy race')} value={rules.foe} onChange={foe => set({ foe })} locale={locale} /></div></Panel>
      <Panel title={s('战场', 'Battlefield')}><LandPick rules={rules} onChange={set} locale={locale} />
        <label className="sl-seed"><span>{s('地图种子', 'Map seed')}</span><input type="number" min={1} max={999999} value={seed} onChange={event => { const next = Math.floor(Number(event.target.value)); if (next > 0 && next < 1e6) setState(lastRules.write({ seed: next, fixed: true, rules: { ...rules, layout: next % LAYOUTS } })) }} /><button type="button" aria-label={s('换一个种子', 'Another seed')} onClick={() => { const next = newSeed(); setState(lastRules.write({ seed: next, fixed: true, rules: { ...rules, layout: next % LAYOUTS } })) }}><Glyph name="dice" size={18} /></button><Switch label={s('每次都用它', 'Use it every time')} on={fixed} onChange={fixed => setState(lastRules.write({ fixed }))} /></label></Panel>
      <Panel title={s('对手', 'Opponent')}><Choice label={s('难度', 'Difficulty')} value={rules.band} onChange={band => set({ band })} options={BANDS.map(b => [b.id, b.name[locale]] as const)} tip={band.tip[locale]} />
        <Choice label={s('打法', 'Doctrine')} value={rules.doctrine} onChange={doctrine => set({ doctrine })} options={[['any', s('随机', 'Any')] as const, ...DOCTRINES.map(d => [d.id, d.name[locale]] as const)]} tip={doctrine?.tip[locale] ?? s('开战时揭晓', 'You find out when it starts')} /></Panel>
      <Panel title={s('规则', 'Rules')}><Choice label={s('天象', 'Sky')} value={rules.sky} onChange={sky => set({ sky })} options={[['none', s('晴空', 'Clear')] as const, ...SKIES.map(o => [o.id, <><Glyph name={skyGlyph(o.id)} size={16} />{o.name[locale]}</>] as const)]} tip={sky?.tip[locale]} />
        <Choice label={s('开局资源', 'Starting crystals')} value={rules.purse} onChange={purse => set({ purse })} options={PURSES.map(p => [p.id, p.name[locale]] as const)} tip={PURSES.find(p => p.id === rules.purse)!.tip[locale]} />
        <Switch label={s('资源点', 'Places on the map')} on={rules.places} onChange={places => set({ places })} /><Switch label={s('恒星风暴', 'Star storm')} tip={s(`第 ${STORM / 60} 分钟逼近，第 ${BURNING / 60} 分钟起灼烧双方核心，逼出胜负`, `Closes in after ${STORM / 60} minutes. After ${BURNING / 60} both cores burn, which forces an end`)} on={rules.storm} onChange={storm => set({ storm })} /></Panel></div>
    <div className="sl-launch"><p>{standard(rules) ? best ? s(`${band.name.zh}最快 ${clock(best)}`, `Best against a ${band.name.en}: ${clock(best)}`) : s('标准规则，胜局计入最快纪录', 'Standard rules: wins count for the best time') : s('自定义规则，不计最快纪录', 'Rules of your own: no best times')}</p><Button kind="gold" glyph="swords" onClick={() => fight(rules)}>{s('开战', 'To battle')}</Button></div>
  </Page>
}
