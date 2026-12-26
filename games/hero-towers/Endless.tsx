import { useMemo } from 'react'
import type { Locale } from '../../src/shared/types'
import { endlessRecord } from '../../src/web/minigames/hero-towers/campaign'
import { ENDLESS_BIOMES, endlessLevel, type EndlessOptions } from '../../src/web/minigames/hero-towers/endless'
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../../src/web/minigames/hero-towers/levels'
import type { Difficulty, MapDef } from '../../src/web/minigames/hero-towers/types'
import { GameIcon } from '../../src/web/minigames/hero-towers/icons'
import { WonderLine, wonderOf } from '../../src/web/minigames/hero-towers/WonderPanel'
import { readTech } from '../../src/web/minigames/hero-towers/BattleScreen'
import { techGold, techLives } from '../../src/web/minigames/hero-towers/tech'

export const roll = () => 100000 + Math.floor(Math.random() * 900000)
export type Setup = EndlessOptions & { difficulty: Difficulty }
/** Where the player can build: the post an ally of the map's wonder will stand on is not one of them. */
const sitesOf = ({ pads, wonder }: MapDef) => pads.filter((_, i) => !wonder?.spots.some(s => s.pad === i))

function Preview({ map }: { map: MapDef }) {
  const colors = { meadow: '#417c57', snow: '#80aabc', desert: '#bf793c', swamp: '#377369', volcano: '#903f31',
    crystal: '#66549d', storm: '#345d81', shadow: '#56365d' }
  return <svg className="preview" viewBox={[-1, -1, map.width + 2, map.height + 2].join(' ')} aria-hidden="true">
    <rect x={-1} y={-1} width={map.width+2} height={map.height+2} fill={colors[map.biome]}/>
    <g fill="#0d233547">
      {map.nodes.map((p, i) => <circle key={i} cx={p.x} cy={p.z} r=".5" />)}
    </g>
    {map.paths.slice(0, map.lanes).map((path, i) => {
      const points = path.map(p => p.x + ',' + p.z).join(' ')
      return <g key={i} fill="none" strokeLinejoin="round" strokeLinecap="round">
        <polyline points={points} stroke="#4c2b2099" strokeWidth="1.48"/>
        <polyline points={points} stroke="#f3c788" strokeWidth="1.1"/>
        <polyline points={points} stroke="#9a6438" strokeWidth=".09" strokeDasharray=".5 .45"/>
        <circle cx={path[0].x} cy={path[0].z} r=".58" fill="#e85436" stroke="#fff2be" strokeWidth=".14" />
      </g>
    })}
    {sitesOf(map).map((p,i) => <circle key={i} cx={p.x} cy={p.z} r=".47" fill="#263747" stroke="#ffebad" strokeWidth=".14"/>)}
    {map.wonder?.spots.map((p, i) => <circle key={i} cx={p.x} cy={p.z} r=".62" fill="#1a140f" stroke={wonderOf(map)!.color} strokeWidth=".3"/>)}
    <path transform={'translate(' + map.castle.x + ' ' + map.castle.z + ')'}
      d="M-1 1v-2h.5v.5h.3v-.5h.4v.5h.3v-.5H1v2H.3V.4h-.6V1Z" strokeWidth=".15" stroke="#fff2be" fill="#154eb5"/>
  </svg>
}

export function Endless({ locale, options, change, start }: {
  locale: Locale; options: Setup; change: (o: Setup) => void; start: () => void
}) {
  const zh = locale === 'zh'
  const {seed, lanes, difficulty, biome} = options
  const {map, gold, lives} = useMemo(() => endlessLevel({seed, lanes, biome}, difficulty), [seed, lanes, biome, difficulty])
  const tech = readTech()
  const record = endlessRecord()
  return <div className="setup frame">
    <div className="setup-map">
      <div className="progress-line">
        <span>{ENDLESS_BIOMES[map.biome][locale]} · {zh ? map.lanes + ' 路' : map.lanes + (map.lanes === 1 ? ' lane' : ' lanes')}</span>
        <b>#{seed}</b>
      </div>
      <Preview map={map} />
      <div className="map-facts"><GameIcon name="heart"/>{lives + techLives(tech)}<GameIcon name="coin"/>{Math.round(gold * techGold(tech) / 5) * 5}
        <GameIcon name="watchtower"/>{sitesOf(map).length}
        <button className="reroll" onClick={() => change({...options, seed:roll()})}>
          <svg viewBox="0 0 24 24" width="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg>
          {zh ? '换张地图' : 'Reroll'}</button></div>
      <WonderLine map={map} locale={locale}/>
    </div>
    <div className="setup-options">
      <small className="kicker">{!record ? (zh ? '尚无纪录' : 'No record yet') : zh ? '最高纪录 · 第 ' + record + ' 波' : 'Best wave · ' + record}</small>
      <h2>{zh ? '无尽模式' : 'Endless'}</h2>
      <p>{zh ? '每 5 波迎战小首领，每 10 波改由大首领领军，每 25 波由章节首领登场。第 30 波起可能遇到双首领，第 90 波起当心三首领联手。' :
        'Mini bosses every 5 waves, great bosses every 10. Chapter bosses take priority every 25 waves. Duos can appear from wave 30 and trios from wave 90.'}</p>
      <label>{zh ? '战场地形' : 'Terrain'}
        <select value={biome} onChange={event => change({...options, biome:event.target.value as Setup['biome']})}>
          <option value="random">{zh ? '随机地形' : 'Random terrain'}</option>
          {Object.entries(ENDLESS_BIOMES).map(([id, name]) => <option key={id} value={id}>{name[locale]}</option>)}
        </select>
      </label>
      <fieldset><legend>{zh ? '进攻路线' : 'Attack lanes'}</legend>
        {(['random',1,2,3,4] as const).map(n => <button key={n} aria-pressed={lanes === n}
          onClick={() => change({...options, lanes:n})}>{n === 'random' ? (zh ? '随机' : 'Any') : n}</button>)}
      </fieldset>
      <fieldset><legend>{zh ? '难度' : 'Difficulty'}</legend>
        {DIFFICULTY_ORDER.map(d => <button key={d} aria-pressed={d === difficulty}
          onClick={() => change({...options, difficulty:d})}>{DIFFICULTIES[d].name[locale]}</button>)}
      </fieldset>
      <button className="action" onClick={start}>{zh ? '进入战场' : 'Enter battle'}</button>
      <small>{zh ? '第 21 波起多兵种协同，第 51 波起提防空降。可用全部防御塔，英雄经验仅本局有效。' :
        'Mixed squads from wave 21, airborne raids from 51. All towers available. Experience earned stays in this run.'}</small>
    </div>
  </div>
}
