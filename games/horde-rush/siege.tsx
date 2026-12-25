import { useId, useMemo, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { FIELDS, type LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { buildMap } from '../../src/web/minigames/horde-rush/maps'
import { biomes, terrains, endless, entrances, type EndlessOptions } from './campaign'
import { Icon } from './seals'
import type { AchievementBook } from './achievements'

export const freshSeed = () => 1 + Math.floor(999999 * Math.random())
const settings = [['草原','Meadow'],['山谷','Valley'],['沙海','Desert'],['雪岭','Snow'],['火山','Volcano']]
const lands = ['#809650','#487355','#cd9356','#a1bdc7','#815441']
export const difficulties = { easy: ['从容','Easy'], normal: ['标准','Normal'], hard: ['险境','Hard'] }

export function Scout({def}: {def: LevelDef}) {
  const id = useId()
  const map = useMemo(() => buildMap(def.map), [def])
  return <svg className="scout" viewBox={[-4,-6,map.w+8,map.h+12].join(' ')} aria-hidden="true">
    <defs><pattern id={id+"-grid"} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5V0H5" fill="none" stroke="#fff" strokeWidth=".18" opacity=".32"/></pattern></defs>
    <rect width={map.w} height={map.h} fill={lands[biomes.indexOf(map.biome)]}/>
    <rect width={map.w} height={map.h} fill={"url(#"+id+"-grid)"} />
    <clipPath id={id+"-land"}><rect width={map.w} height={map.h} /></clipPath>
    <g clipPath={"url(#"+id+"-land)"}>{map.shapes.map((s,i) => <polyline key={i} points={s.pts.map(p => p.join(',')).join(' ')}
      stroke={{lake:'#2d7793',ridge:'#695649',wood:'#1f4933'}[s.kind]} strokeWidth={2*s.r} strokeLinecap="round" strokeLinejoin="round" fill="none"/>)}</g>
    {map.roads.map((r,i) => <polyline key={i} points={Array.from({length:r.n},(_,k)=>r.x[k]+','+ r.z[k]).join(' ')}
      stroke="#ffe09b" strokeDasharray="1.2 2.2" strokeLinecap="round" strokeWidth="1.6" fill="none"/>)}
    {map.gates.map((g,i) => <path key={i} transform={'translate('+g.x+' '+g.z+') rotate('+(-Math.atan2(g.dx,g.dz)*180/Math.PI)+')'} d="M-4 -3H4L0 4Z" fill="#da3623" stroke="#fff2c4" strokeWidth=".7"/>)}
    <path d="M0 -5L4 0 0 6 -4 0Z" transform={'translate('+map.core.x+' '+map.core.z+')'} fill="#21d9ff" stroke="#fff"/>
  </svg>
}

export function Siege({lang,book,options,set,play,scout}: {lang: Locale; book: AchievementBook; options: EndlessOptions;
  set(next: EndlessOptions): void; scout(def: LevelDef): void; play(def: LevelDef): void}) {
  const zh = lang === 'zh', i = zh ? 0 : 1
  const random = zh ? '随机' : 'Random'
  const [seed, change] = useState(String(options.seed))
  const def = useMemo(() => {
    try { return endless(options) } catch { return null }
  }, [options])
  const edit = (patch: Partial<EndlessOptions>) => set({...options, ...patch})
  const cap = options.topology && options.topology !== 'random' ? entrances(options.topology) : 3
  const valid = !!def && Number(seed) === options.seed
  return <div className="siege panel">
    <section className="preview">
      {valid && def ? <><div className="eyebrow">{FIELDS[terrains.indexOf(def.map.topology)]?.[lang]} · {settings[biomes.indexOf(def.map.biome)][i]} · {def.map.gates}{zh ? ' 路' : ' gates'}</div>
        <Scout def={def}/><small><b>▼</b> {zh ? '敌军入口' : 'Gates'}　　 <strong>◆</strong> {zh ? '核心' : 'Core'}</small></>
        : <p>{zh ? '输入 1 至 999999 的编号，或重抽地图。' : 'Enter a seed from 1 to 999999 or reroll.'}</p>}
    </section>
    <div className="siege-form">
      <div className="siege-head"><h2>{zh ? '无尽守城' : 'Endless siege'}</h2>
        <button onClick={() => {
          const next = freshSeed()
          change(String(next))
          set({seed:next,difficulty: (['easy','normal','hard'] as const)[Math.floor(Math.random()*3)]})
        }}><Icon name="reroll" size={17}/>{zh ? '全部随机' : 'Randomize all'}</button>
      </div>
      <p>{zh ? '一张地图，坚守到底。每 5 波迎战小首领，每 10 波由大首领率精锐取代。敌军一波强过一波，看你能撑到第几波。' :
        'Hold one field to the last. A captain attacks every 5 waves. Every 10th wave a warlord and elite guard take its place. They only grow stronger, so see how far you get.'}</p>
      <div className="segments">{(Object.keys(difficulties) as (keyof typeof difficulties)[]).map(d =>
        <button key={d} aria-pressed={options.difficulty === d} onClick={() => edit({difficulty:d})}>{difficulties[d][i]}</button>)}</div>
      <div className="fields">
        <label>{zh ? '地貌' : 'Biome'}<select value={options.biome ?? 'random'} onChange={e => edit({biome:e.target.value as EndlessOptions['biome']})}>
          <option value="random">{random}</option>{biomes.map((b,j) => <option key={b} value={b}>{settings[j][i]}</option>)}</select></label>
        <label>{zh ? '地形' : 'Terrain'}<select value={options.topology ?? 'random'} onChange={e => {
          const topology = e.target.value as NonNullable<EndlessOptions['topology']>
          edit({topology, gates:topology !== 'random' && options.gates && options.gates > entrances(topology) ? undefined : options.gates})
        }}><option value="random">{random}</option>{terrains.map((t,j) => <option key={t} value={t}>{FIELDS[j][lang]}</option>)}</select></label>
        <label>{zh ? '进攻口' : 'Gates'}<select value={options.gates ?? ''} onChange={e => edit({gates:(+e.target.value || undefined) as EndlessOptions['gates']})}>
          <option value="">{random}</option>{[1,2,3].slice(0,cap).map(k => <option key={k}>{k}</option>)}</select></label>
      </div>
      <div className="seed">
        <label>{zh ? '地图编号' : 'Map seed'}<input inputMode="numeric" value={seed} maxLength={6} onChange={e => {
          const v = e.target.value.replace(/\D/g,'')
          change(v)
          if (+v) edit({seed:+v})
        }}/></label>
        <button className="plain" onClick={() => {const v = freshSeed(); change(String(v)); edit({seed:v})}}><Icon name="reroll" size={19}/>{zh ? '重抽地图' : 'Reroll'}</button>
      </div>
      <small>{zh ? '本难度最高守住' : 'Best on this difficulty'}　{zh ? '手动' : 'Manual'} {book.records.manual.best[options.difficulty]} · {zh ? '托管' : 'Auto'} {book.records.auto.best[options.difficulty]}</small>
      <div className="siege-actions">
        <button disabled={!valid} className="plain" onClick={()=>def && scout(def)}>{zh ? '查看敌情' : 'Scout'}</button>
        <button disabled={!valid} className="gold" onClick={() => def && play(def)}>{zh ? '开始坚守' : 'Hold the line'}<Icon name="next"/></button>
      </div>
    </div>
  </div>
}
