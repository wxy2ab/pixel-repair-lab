// Two armies for the machine to lead, the field they meet on, and what comes after them.
import { useState } from 'react'
import type { Locale } from '../../../src/shared/types'
import { BANDS } from '../../../src/web/minigames/star-claw/bands'
import { DOCTRINES } from '../../../src/web/minigames/star-claw/commander'
import { Glyph, skyGlyph } from '../../../src/web/minigames/star-claw/glyphs'
import { SKIES } from '../../../src/web/minigames/star-claw/sky'
import type { Side } from '../../../src/web/minigames/star-claw/types'
import { LandPick, RacePick } from '../FreeSetup'
import { words } from '../route'
import { Button, Choice, Panel, Switch } from '../ui'
import { PURSES } from '../war'
import { anyBout, anySeed, bandOf, doctrineOf, goldOf, type Bout, type Corner, type Mode } from './bout'
import { habits, keepHabits, type Habits } from './book'

export const MODES: readonly (readonly [Mode, zh: string, en: string, zhTip: string, enTip: string])[] = [
  ['same', '老对手，新战场', 'Same armies, new field', '两军不变，每局换一张地图', 'The armies stay, every battle gets another map'], ['random', '全部随机', 'All at random', '种族、打法、地图和天象都重新抽', 'Races, doctrines, map and sky are drawn anew'],
  ['races', '五族轮战', 'All five races', '十种对阵依次上演，走完一轮再换边', 'All ten pairs in turn, then once more with the sides changed'],
]
export function Prepare({ locale, onStart }: { locale: Locale; onStart: (bout: Bout) => void }) {
  const s = words(locale), [own, setOwn] = useState(habits), { left, right, ground, mode } = own, set = (change: Partial<Habits>) => { keepHabits(change); setOwn({ ...own, ...change }) }, sky = SKIES.find(o => o.id === ground.sky)
  return <><div className="sw-setup">
    <div className="sw-corners"><Army side={0} corner={left} locale={locale} onChange={left => set({ left })} /><div className="sw-swap"><Button onClick={() => set({ left: right, right: left })} aria-label={s('两边互换', 'Swap sides')}>⇄<span>{s('换边', 'Swap')}</span></Button><Button glyph="dice" onClick={() => { const { corners: [left, right], ground } = anyBout(); set({ left, right, ground }) }}>{s('随机', 'Random')}</Button></div><Army side={1} corner={right} locale={locale} onChange={right => set({ right })} /></div>
    <Panel title={s('战场', 'Battlefield')}><LandPick rules={ground} onChange={change => set({ ground: { ...ground, ...change } })} locale={locale} /></Panel>
    <Panel title={s('规则', 'Rules')}><Choice label={s('天象', 'Sky')} value={ground.sky} onChange={sky => set({ ground: { ...ground, sky } })} options={[['none', s('晴空', 'Clear')] as const, ...SKIES.map(o => [o.id, <><Glyph name={skyGlyph(o.id)} size={16} />{o.name[locale]}</>] as const)]} tip={sky?.tip[locale]} />
      <Switch label={s('资源点', 'Places on the map')} on={ground.places} onChange={places => set({ ground: { ...ground, places } })} /><Switch label={s('恒星风暴', 'Star storm')} tip={ground.storm ? s('八分钟后灼烧两座核心，逼双方分出胜负', 'Burns both cores after eight minutes and forces an end') : s('没有风暴，势均力敌时可能打很久', 'Without it, even armies may fight for very long')} on={ground.storm} onChange={storm => set({ ground: { ...ground, storm } })} /></Panel>
    <Panel title={s('打完之后', 'Afterwards')}><Choice label={s('下一局', 'Next battle')} value={mode} onChange={mode => set({ mode })} options={MODES.map(([id, zh, en]) => [id, s(zh, en)] as const)} tip={(([, , , zh, en]) => s(zh, en))(MODES.find(o => o[0] === mode) ?? MODES[0])} /></Panel>
  </div>
    <div className="sl-launch"><p>{s('双方都由 AI 指挥，不影响你的战绩', 'The AI leads both armies. Your own records stay as they are')}</p><Button kind="gold" glyph="eye" onClick={() => onStart({ corners: [left, right], ground, seed: anySeed() })}>{s('开始观战', 'Watch')}</Button></div></>
}
function Army({ side, corner, locale, onChange }: { side: Side; corner: Corner; locale: Locale; onChange: (corner: Corner) => void }) {
  const s = words(locale), band = bandOf(corner.band), set = (change: Partial<Corner>) => onChange({ ...corner, ...change }), name = side ? s('红方', 'Red') : s('蓝方', 'Blue')
  return <section className="sw-corner" data-side={side} aria-label={name}><h2>{name}</h2>
    <RacePick label={s('种族', 'Race')} value={corner.race} onChange={race => set({ race })} locale={locale} />
    <Choice label={s('实力', 'Strength')} value={corner.band} onChange={band => set({ band })} options={BANDS.map(b => [b.id, b.name[locale]] as const)} tip={s(`判断力 ${band.wit * 100}，采矿效率 ${Math.round(band.eco * 100)}%`, `Judgement ${band.wit * 100}, mining at ${Math.round(band.eco * 100)}%`)} />
    <Choice label={s('打法', 'Doctrine')} value={corner.doctrine} onChange={doctrine => set({ doctrine })} options={[['any', s('随机', 'Any')] as const, ...DOCTRINES.map(d => [d.id, d.name[locale]] as const)]} tip={corner.doctrine === 'any' ? s('开战时抽一种', 'Drawn when it starts') : doctrineOf(corner.doctrine).tip[locale]} />
    <Choice label={s('开局晶矿', 'Starting crystals')} value={corner.purse} onChange={purse => set({ purse })} options={PURSES.map(p => [p.id, `${p.name[locale]} ${goldOf(p.id)}`] as const)} /></section>
}
