import React, { useState } from 'react'
import { aidById, BUILDS, coreForLevel, researchById, resortsOf, skillById, UNITS } from './content'
import { artById, pathsOf, tell } from './paths'
import { SIEGE } from './engine'
import { iconFor, Mark } from './marks'
import type { Command, Sortie } from './sortie'
import type { Selection } from './lens'
import { ARMORS, KINDS, REFUSED } from './text'

const drills={
  line:{zh:'步兵横阵',en:'Infantry line'},volley:{zh:'远射横阵',en:'Firing line'},
  wedge:{zh:'骑兵楔阵',en:'Rider wedge'},column:{zh:'推进纵队',en:'Column'},
}
export interface Desk {
  lang:'zh'|'en'
  game:Sortie
  selected?: Selection
  select: (pick?:Selection)=>void
  issue: (command:Command)=>void
  aim?:string
  target:(id?:string)=>void
  inspect:()=>void
}
export function Orders({lang:l,game,selected,select,issue,aim,target,inspect}:Desk) {
  const zh=l==='zh', {battle:b,own,lesson,side}=game, glow=lesson?.mark
  const [category,setCategory]=useState<'camp'|'battery'|'support'>('camp')
  const [confirm,ask]=useState(-1)
  const s=selected?.kind==='struct'?b.structById(selected.id):undefined
  const price=s?b.upgradePrice(s):null
  const slots=b.slots[side], free=slots.find(p=>!p.struct)
  const unit=selected?.kind==='unit' ? selected.id : -1
  const def=UNITS[b.type[unit]]
  const company=unit>=0 && b.alive[unit] && selected?.gen===b.gen[unit]?b.formationOf(unit):null
  const scale=b.config.metresPerCell??2
  const site=selected?.kind==='site'?slots[selected.id]:undefined
  const options=BUILDS.filter(d=>d.side===side && (!own.builds || own.builds.includes(d.id)))
  const tabs=(['camp','battery','support'] as const).filter(k=>options.some(d=>d.kind===k))
  const cats=tabs.includes(category)?category:tabs[0]
  const groups=options.length>7
  const bar=(name:string,sub:string)=><div className="caption"><strong>{name}</strong><small>{sub}</small></div>
  if(unit>=0 && def) {
    const present=company?.members.filter(i=>b.alive[i]&&b.formationOf(i)===company)
    const tactic=company?.waiting&&company.musterX!==undefined&&Math.abs(b.x[unit]-b.px[unit])>.02?
      (zh?'前移集结':'Moving up'):company?.waiting?(zh?'待命 · 第'+(1+company.echelon!)+'梯队':'Reserve · '+(1+company.echelon!)):
      company?.detour?(zh?'分路包抄':'Flank march'):
      company?.maneuver===4&&company.shoulder?(zh?'沿侧回撤':'Peeling off'):
      company?.passing?(zh?'靠侧让行':'Making way'):
      company?.maneuver===4?(zh?'回马集结':'Regrouping'):
      company?.maneuver===5?(zh?'再冲锋':'Charging again'):
      company?.maneuver===1?(zh?'侧翼迂回':'Outflanking'):
      company?.maneuver===2?(zh?'绕至敌后':'Sweeping behind'):
      company?.maneuver===3&&b.ticks<company.end?(zh?'回切突袭':'Rear attack'):
      company?.cover?(zh?'交替掩护':'Covering'):
      company?.bound?(zh?'交替推进':'Advancing'):
      b.fighting[unit]?(company?.drill==='volley'?(zh?'齐射':'Volley'):(zh?'接战':'Engaged')):
      company?.calledAt && b.ticks-company.calledAt<108?
        company.call==='wing'?(zh?'侧翼增援':'Flank support'):company.call==='relief'?(zh?'驰援前线':'Relieving front'):(zh?'梯队跟进':'Reinforcing'):
      b.rushing[unit]>.45?(zh?'冲锋':'Charging'):
      company?.escort?(zh?'护送破城车':'Screening the ram'):
      company?.easing?(zh?'接应护卫':'Meeting the escort'):
      company?.duty==='relief'?(zh?'增援缺口':'Reinforcing the breach'):
      (company?.fold??0)>.6?(zh?'收队过桥':'Crossing in files'):
      company?.duty==='breach'?b.side[unit]?(zh?'协同反攻':'Counterattack'):(zh?'协同攻城':'Siege column'):
      company?.duty==='wing'?(zh?'侧翼牵制':'Flank pressure'):
      company?.duty==='screen'?(zh?'驰援桥头':'Covering the crossing'):(zh?'行军':'Marching')
    return <div className="orders">
      <button onClick={inspect}><Mark name="focus"/>{def.name[l]}</button>
      {company && present && bar(drills[company.drill][l],present.length+'/'+company.members.length+' · '+tactic)}
      {bar('Lv.'+b.rank[unit]+' · '+ARMORS[def.armor][l],def.tip[l])}
      {bar('HP '+Math.max(0,Math.ceil(b.hp[unit]))+'/'+Math.ceil(b.max[unit]),'DPS '+def.dps+' · '+(scale*def.range).toFixed(1)+' m')}
      {bar((scale*def.speed).toFixed(1)+' m/s',b.burning[unit]>b.time?(zh?'燃烧':'Burning'):b.slow[unit]>b.time?(zh?'减速':'Slowed'):b.fighting[unit]?(zh?'交战':'Fighting'):b.rushing[unit]>.6?(zh?'冲锋':'Charging'):(zh?'行军':'Marching'))}
    </div>
  }
  if (s) return <div className="orders">
    <button onClick={inspect}><Mark name="focus"/>{s.def?.name[l] ?? (s.kind==='core'?zh?'核心':'Keep':s.kind==='gate'?zh?'城门':'Gate':s.kind==='wall'?zh?'城墙':'Wall':zh?'护核塔':'Bastion')} · {s.level}</button>
    {bar('HP '+Math.ceil(s.hp)+'/'+Math.ceil(s.max),s.queue[0] ? (researchById.get(s.queue[0].id)?.name[l]??artById.get(s.queue[0].id)?.art.name[l])+' '+Math.ceil(s.queue[0].left)+'s ×'+s.queue.length :
      b.time<s.jamUntil?(zh?'封锁中':'Blocked'):s.path?.name[l]??s.def?.tip[l]??(zh?'防守核心':'Defend the keep'))}
    {s.side===side && <>
      {price!==null && (s.level===4 && s.def ? pathsOf(s.def.id).map(p=><button key={p.id} title={p.tip[l]} onClick={()=>issue(['upgrade',s.id,p.id])}>{p.name[l]}<small>◆ {price}</small></button>) :
        <button className="buy" data-glow={glow==='upgrade'} onClick={()=>issue(['upgrade',s.id,''])}>{zh?'升级':'Upgrade'}<small>{s.def && own.core.level<coreForLevel(s.level+1)?(zh?'核心 ':'Keep ')+coreForLevel(s.level+1):'◆ '+price}</small></button>)}
      {s.kind==='camp' && <>
        <select aria-label={zh?'行军路线':'Road'} value={s.lane} onChange={e=>issue(['lane',s.id,Number(e.target.value)])}>
          <option value="-1">{zh?'自动分路':'Auto lane'}</option>
          {b.field.lanes.map((road,i)=><option key={i} value={i}>{road.name[l]}</option>)}
        </select>
        {b.time>=SIEGE.after && <button onClick={()=>issue(['besiege',s.id,Math.max(0,s.lane)])}>{zh?'攻坚令':'Assault'}<small>◆ {SIEGE.price}</small></button>}
      </>}
      {s.def?.research?.map(id=>{
        const p=researchById.get(id)!, done=own.done.has(id), prereq=p.after&&!own.done.has(p.after) && researchById.get(p.after)
        return <button className="science" key={id} disabled={done} data-glow={glow==='research:'+id} onClick={()=>issue(['research',s.id,id])}>
          {p.name[l]} · {done?'✓':'◆ '+p.cost}
          <small>{prereq?'← '+prereq.name[l]:p.tip[l]}</small>
        </button>
      })}
      {s.path?.arts.map(a=><button key={a.id} title={tell(a.perk,s.def!,s.path)[l]} disabled={b.artPrice(s,a.id)===null} onClick={()=>issue(['study',s.id,a.id])}>
        {a.name[l]} {b.rankOf(s,a.id)}/{a.ranks}<small>◆ {b.artPrice(s,a.id)??'✓'}</small></button>)}
      {s.def && <>
        <button data-glow={glow==='hand'} onClick={()=>issue(['repair',s.id])}>{zh?'抢修':'Repair'}<small>◆ {Math.ceil(b.repairPrice(s))}</small></button>
        <button aria-pressed={s.auto} onClick={()=>issue(['maintain',s.id])}>{zh?'自修':'Upkeep'}</button>
        <button data-glow={glow==='demolish'} onClick={()=>{if(confirm===s.id||glow==='demolish'){issue(['demolish',s.id]);select()}else ask(s.id)}}>{confirm===s.id?(zh?'确认拆除':'Confirm'):(zh?'拆除':'Salvage')}<small>+{b.refund(s)}</small></button>
      </>}
      {s.kind==='core' && <button aria-pressed={own.relief} onClick={()=>issue(['relief'])}>{own.relief?(zh?'援军':'Relief'):(zh?'坚守':'Stand')}</button>}
    </>}
  </div>
  if(site) return <div className="orders">
    {groups && <div className="tabs">{tabs.map(k=><button key={k} aria-pressed={cats===k} onClick={()=>setCategory(k)}>{KINDS[k][l]}</button>)}</div>}
    {options.filter(d=>!groups||d.kind===cats).map(d=>{
      const reason=b.unlocked(side,d.id), cost=b.buildPrice(side,d)
      return <button key={d.id} title={d.tip[l]} data-glow={glow==='card:'+d.id} data-faint={!!reason||cost>own.gold}
        onClick={()=>issue(['build',site.index,d.id])}><Mark name={iconFor(d.id)} size={24}/>{d.name[l]}
        <small>{reason==='core'?(zh?'核心 ':'Keep ')+d.core:reason==='after'? '← '+BUILDS.find(k=>k.id===d.after)?.name[l]:reason?REFUSED[reason][l]:'◆ '+cost}</small></button>
    })}
  </div>
  return <div className="orders">
    <button className="buy" data-glow={glow?.startsWith('card')} disabled={!free} onClick={()=>free && select({kind:'site',id:free.index})}>
      <Mark name="tower" size={24}/>{zh?'建造':'Build'}<small>{slots.filter(p=>!p.struct).length} / {slots.length}</small></button>
    <button onClick={()=>select({kind:'struct',id:own.core.id})}><Mark name="shield"/>{zh?'核心':'Keep'}<small>Lv.{own.core.level}</small></button>
    <button data-glow={glow==='auto'} aria-pressed={own.auto} onClick={()=>issue(['auto'])}><Mark name="gear"/>{zh?'自动维修':'Auto repair'}<small>{own.auto?'ON':'OFF'}</small></button>
    {own.skills.map(state=>{
      const skill=skillById.get(state.id)!
      return <button key={state.id} title={skill.tip[l]} data-glow={glow==='skills'} aria-pressed={aim===state.id}
        onClick={()=>skill.area ? target(aim===state.id?undefined:state.id) : issue(['cast',state.id,0,0])}>
        <Mark name="flame"/>{skill.name[l]}<small>{state.readyAt>b.time?Math.ceil(state.readyAt-b.time)+'s':zh?'施放':'Cast'}</small></button>
    })}
    {b.time<own.perilUntil && resortsOf(side).map(r=><button key={r.id} title={r.tip[l]} data-glow onClick={()=>issue(['resort',r.id])}>{r.name[l]}<small>◆ {r.cost}</small></button>)}
    {own.aids.map(id=>{
      const aid=aidById.get(id)!, left=own.aidReady[id]-b.time
      return <button key={id} title={aid.tip[l]} data-glow={glow==='aid:'+id} data-faint={!!b.aidState(side,id)}
        onClick={()=>issue(['summon',id])}><Mark name={iconFor(id)}/>{aid.name[l]}<small>{left>0?Math.ceil(left)+'s':'✦ '+aid.points}</small></button>
    })}
  </div>
}
