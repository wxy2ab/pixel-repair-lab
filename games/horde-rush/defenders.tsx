import { useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { ACES, ACE_PLANS } from '../../src/web/minigames/horde-rush/aces'
import type { LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { HOUSES, CAMP_PLANS, TOWER_PLANS, MINE_PLANS, WALL_PLANS, RESEARCH, isTower, isCamp, isHall, planOf } from '../../src/web/minigames/horde-rush/tech'
import { UNITS } from '../../src/web/minigames/horde-rush/units'
import { Scouting } from './scouting'

export function FieldGuide({def,lang}: {def:LevelDef;lang:Locale}) {
  const [army, switchSide] = useState(false)
  const zh = lang === 'zh'
  const topics = RESEARCH.filter(r=>def.open.includes(r.lab) && def.studies(r))
  const items = [...def.walls.map(k=>WALL_PLANS[k]), ...def.mines.map(k=>MINE_PLANS[k])]
  return <section className="field-guide">
    <div className="segments">
      <button aria-pressed={!army} onClick={()=>switchSide(false)}>{zh?'敌军波次':'Enemy waves'}</button>
      <button aria-pressed={army} onClick={()=>switchSide(true)}>{zh?'守军手册':'Defenders'}</button>
    </div>
    <div hidden={army}><Scouting lang={lang} def={def}/></div>
    {army && <div className="defenders">
      <h3>{zh?'初始金币':'Starting gold'}　{def.gold}</h3>
      <p>{zh?'点开建筑查看用途与专精。建筑下方标出本关的研究条件。':'Select a building for its role, specializations and research requirements.'}</p>
      {HOUSES.map(k=>{
        const start = def.open.includes(k), tech = topics.find(t=>t.unlocks===k)
        if (!start && !tech) return null
        const plan = planOf(k)
        const paths = isTower(k) ? TOWER_PLANS[k].callings : isCamp(k) ? CAMP_PLANS[k].callings : []
        return <details key={k}>
          <summary><b style={{borderColor:plan.tint}}>{plan.name[lang]}</b>　{plan.cost}{zh?' 金':' gold'}{!start && (zh?' · 需研究':' · Research')}</summary>
          <p>{plan.about[lang]}</p>
          {!start && tech && <small>{planOf(tech.lab).name[lang]} Lv.{tech.need} · {tech.name[lang]} · {tech.cost}{zh?' 金':' gold'}</small>}
          {paths.map(c=><p key={c.name.en}><b>{c.name[lang]}</b>　{c.about[lang]}</p>)}
          {isHall(k) && ACES.map(a=><p key={a}><b>{UNITS[a].name[lang]}</b>　{ACE_PLANS[a].cost}{zh?' 金':' gold'}　{ACE_PLANS[a].about[lang]}</p>)}
          {topics.filter(t=>t.lab===k && (t.id.startsWith('hero-') || t.id.startsWith('core-'))).map(t=>
            <p key={t.id}><b>{t.name[lang]}</b>　{t.about[lang]}</p>)}
        </details>
      })}
      {items.map(t=><details key={t.name.en}>
        <summary><b style={{borderColor:t.tint}}>{t.name[lang]}</b>　{t.cost}{zh?' 金':' gold'}</summary>
        <p>{t.about[lang]}</p>
      </details>)}
    </div>}
  </section>
}
