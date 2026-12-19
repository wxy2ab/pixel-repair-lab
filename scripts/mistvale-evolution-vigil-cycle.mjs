// Intercept a looming defeat before spending the turn's orders, then
// resolve any movement only after ordinary recruiting and combat.
import {sector} from './mistvale-evolution-vigil-sector.mjs'
import {assembly} from './mistvale-evolution-vigil-precontact.mjs'
import {station} from './mistvale-evolution-vigil-rays.mjs'
import {board} from './mistvale-evolution-vigil-cycle-model.mjs'
const xy=p=>({x:p.x,y:p.y,z:p.z??0})
const severity=(risk,hp)=>risk.risk+.25*Math.max(0,risk.peak-hp)
const atRisk=(risk,hp)=>risk.risk>.51*hp||risk.peak>.93*hp

export function alert(M,v,elapsed){
  const f=board(M,v)
  if(!f)return
  const {lord,foes,leaders,s}=f
  const blind=!foes.length&&leaders&&s.fog&&elapsed>=1&&elapsed<=3
  if(!blind&&!foes.length)return
  const risk=f.estimate(lord)
  if(!blind&&!atRisk(risk,lord.hp))return
  const x={...risk,visible:foes.length,blind:!!blind,hp:lord.hp,leaders,from:xy(lord)}
  return {f,x}
}

export function tonic(M,f,x){
  const {s,lord}=f
  if(lord.tonic||!s.bag)return
  const prefer=x.magic*2>=x.peak||x.blind?['veilmist','oakbalm']:['oakbalm','veilmist']
  for(const type of prefer){
    if(M.usable(s,lord,type))return {stage:'cycleTonic',action:{kind:'use',id:lord.id,item:type}}
    if(s.eco){
      const action={kind:'economy',op:'craft',type}
      if(M.economy.quote(s,action))return {stage:'cycleBrew',action}
    }
  }
}
function ward(M,f,x,elapsed){
  const {s,lord}=f,pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<2||lord.order)return
  if(elapsed<2&&pool.points<3&&x.normal<lord.hp*.5)return
  const team=M.recipients(s,lord.id,'ward')
  if(team.some(v=>v.id===lord.id))return {stage:'cycleWard',action:{kind:'order',id:lord.id,order:'ward'}}
}

function restore(M,f){
  const {s,lord,allies,d}=f
  if(lord.hp+7>M.stats(lord).hp)return
  if(M.usable(s,lord,'potion'))return {stage:'cyclePotion',action:{kind:'use',id:lord.id,item:'potion'}}
  for(const u of allies){
    if(u.acted||u.guard||d(lord,u)>1)continue
    for(const skill of M.abilities(u)){
      if(M.skills[skill].kind!=='heal')continue
      const t=M.skillPreview(s,u.id,skill,lord.id)
      if(t&&!t.selfCost&&t.amount)return {stage:'cycleHeal',action:{kind:'skill',id:u.id,target:lord.id,skill}}
    }
  }
}

export function shelter(M,live,f,x){
  const {lord,s,d,allies,known,tile,z,leaders}=f
  if(!lord.mp||lord.acted||lord.guard||lord.transport)return
  const safe=p=>known(p)&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,lord,p)
  const choices=M.moves(live,lord.id,false).filter(p=>p.cost<=lord.mp&&
    (p.z??0)===z&&safe(p)&&p.path.every(safe)&&tile(p)!=='w')
  if(!choices.length)return
  const keep=tile(lord)==='k',hp=lord.hp
  const terrain=p=>{
    const cover=f.conceal(p)
    const adjacent=allies.filter(u=>d(u,p)===1)
    const heal=Math.min(8,Math.max(0,...adjacent.map(u=>M.stats(u).heal??0)))
    const support=Math.min(3,adjacent.length)
    const place=tile(p)==='k'?0:keep?(leaders?4:9):0
    return cover*(x.blind?1.8:1)+place-.22*heal-.48*support+.22*(p.cost??0)
  }
  // A travel-distance proxy only shortlists endpoints. The final score
  // uses fresh terrain, available attacks and side-level reply budgets.
  const options=choices.map(p=>{
    let coarse=terrain(p)
    for(const t of f.sources){
      const gap=d(p,t.u)-t.reach
      if(gap>t.budget)continue
      coarse+=8/(1+Math.max(0,gap)/Math.max(1,t.mp))
    }
    return {p,coarse}
  }).sort((a,b)=>a.coarse-b.coarse).slice(0,10)
  const current=terrain(lord)+severity(x,hp)
  let limit=current-(x.blind?2:3),pick
  for(const {p} of options){
    const predicted=f.estimate(p)
    const score=terrain(p)+severity(predicted,hp)
    if(score>=limit||predicted.risk>x.risk+2)continue
    limit=score
    pick={stage:'cycleShift',action:{kind:'move',id:lord.id,...xy(p)},
      predicted,improvement:Math.round((current-score)*100)/100}
  }
  return pick
}

// Start time is fixed once from the old trace, before this game runs.
// Every later trigger uses the current observation. A defensive shift
// never depends on movement after an attack or replaying a stale queue.
export function cycle(M,ctx,begin,start=sector){
  let opening=true
  function emit(e){
    ctx.notify?.({...e,opening})
    opening=false
    return e.action
  }
  const standard=start(M,{notify:emit,fallback:ctx.fallback})
  return live=>{
    const {round,seat}=live,elapsed=round-begin
    if(elapsed<1)return standard(live)
    let prepared=false,driver,end,stage=0,brew
    return {next(v=live){
      if(v.phase!=='playing'||v.side||v.seat!==seat||v.round!==round)return null
      const issue=(t,x)=>emit({...t,x,round,elapsed})
      if(!prepared){
        prepared=true
        const alarm=alert(M,v,elapsed)
        if(alarm){
          const {f,x}=alarm,t=tonic(M,f,x)
          if(t){
            if(t.stage==='cycleBrew')brew=t.action.type
            return issue(t,x)
          }
        }
      }
      if(brew){
        const item=brew
        brew=null
        const alarm=alert(M,v,elapsed)
        if(alarm&&M.usable(alarm.f.s,alarm.f.lord,item))
          return issue({stage:'cycleTonic',action:{kind:'use',item,id:alarm.f.lord.id}},alarm.x)
      }
      if(!driver){
        if(!stage){
          stage=1
          const alarm=alert(M,v,elapsed)
          const t=alarm&&ward(M,alarm.f,alarm.x,elapsed)
          if(t)return issue(t,alarm.x)
        }
        driver=standard(v)
      }
      if(!end){
        const action=driver.next(v)
        if(action?.kind!=='end')return action
        end=action
      }
      const alarm=stage<=4&&alert(M,v,elapsed)
      if(!alarm)return end
      const {f,x}=alarm
      while(stage<=4){
        const step=stage++
        if(step===4){
          const liveGroup=assembly(M,v)
          if(!liveGroup||!x.blind&&x.magic>=x.peak*.8)continue
          liveGroup.targets=liveGroup.targets.filter(t=>t.u===liveGroup.lord)
          const t=station(M,v,liveGroup,'cycle')
          if(t)return issue({...t,stage:'cyclePost',post:t.x},x)
          continue
        }
        const t=step===1?ward(M,f,x,elapsed):step===2?restore(M,f):shelter(M,v,f,x)
        if(t)return issue(t,x)
      }
      return end
    }}
  }
}
