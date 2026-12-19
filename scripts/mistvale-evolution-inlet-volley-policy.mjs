// Two stationary attackers. Recompute on the real view before the second
// command. No predicted reply, RNG, replay, or private state is requested.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'
import {firstRound} from './mistvale-evolution-inlet-salvo-policy.mjs'

export const arms=['relay','screen']
const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const sortByValue=(a,b)=>b.value-a.value
const action=h=>({kind:'attack',id:h.u.id,target:h.t.id,attack:h.attack})

// A cheap intent bound, not a reachable-cell claim. The targets we can
// actually fire at are separately checked by the public preview.
function priority(P,t,chief,medics){
  const r=P.stats(t)
  function danger(u){
    const steps=Math.max(0,P.distance(t,u)-r.reach)
    return steps>r.mp?0:1/(1+.35*steps)
  }
  const lord=t.type==='leader',risk=danger(chief),aid=Math.max(0,...medics.map(danger))
  return {bonus:lord?70:24+32*risk+14*aid,threat:lord||risk>0||aid>0}
}
function shot(P,s,u,t,priority){
  const gap=P.distance(u,t)
  let best
  for(const [attack,w] of P.stats(u).attacks.entries()){
    if(gap>w.reach)continue
    const odds=P.preview(s,u.id,t.id,attack)
    if(!odds)continue
    const f=P.exchangeOdds(u,t,odds)
    if(f.loss>.13)continue
    const value=f.dealt+priority.bonus*f.kill-.9*f.taken-40*f.loss-5
    if(value>0&&(!best||value>best.value))best={u,t,odds,attack,f,value,priority}
  }
  return best
}
function options(P,s,id){
  const own=s.units.filter(u=>!u.side&&ground(u)),chief=own.find(u=>u.type==='leader')
  if(!chief)return []
  const field=publicField(P,s)
  const medics=own.filter(u=>u!==chief&&P.stats(u).heal>0)
  const ready=own.filter(u=>u!==chief&&!u.acted&&(id==null||id===u.id)&&field.safe(u))
  const shots=[]
  for(const t of s.units){
    // Leave a revival target to the incumbent. A single remaining HP
    // distribution without a plume state cannot represent both lives.
    if(!t.side||!ground(t)||t.gear==='phoenix'||!field.safe(t))continue
    const rank=priority(P,t,chief,medics)
    for(const u of ready){
      const h=shot(P,s,u,t,rank)
      if(h)shots.push(h)
    }
  }
  return shots.sort(sortByValue)
}

// Exact marginal damage under the engine's fixed first-exchange preview.
// Includes defender-first strikes, misses, followups and counterattack
// stopping. The next preview can change at an HP threshold. Geometry and
// surviving supports are approximated as unchanged until the real update.
export function residual(P,{u,t,odds,f}){
  // Same tail probabilities as detach-chance.distribution, but only at
  // attainable damage totals. A 3 x 7 attack needs at most three probes.
  if(t.gear==='phoenix')throw Error('A plume needs a second life state')
  const w=odds.attacker,amounts=[w.damage]
  if(w.crit)amounts.push(w.critDamage)
  if(w.precision)amounts.push(w.precisionDamage)
  const totals=new Set([0])
  for(let j=0;j<w.strikes;j++){
    for(const d of [...totals])for(const hit of amounts)totals.add(Math.min(t.hp,d+hit))
  }
  const left=[]
  let previous=0,mass=1
  for(const d of [...totals].sort((a,b)=>a-b)){
    if(!d)continue
    const tail=d===t.hp?f.kill:P.exchangeOdds(u,{...t,hp:d},odds).kill
    if(!(tail>=-1e-8&&tail<=mass+1e-8))throw Error('Invalid damage distribution')
    if(mass>tail)left.push([t.hp-previous,mass-tail])
    previous=d
    mass=tail
  }
  if(mass>0)left.push([t.hp-previous,mass])
  return left
}
function reserve(shots,u,t){
  return shots.find(h=>h.u===u&&h.t!==t&&h.priority.threat)
}
function select(same,other,mode){
  if(other&&mode==='screen'&&(!same||other.value>same.value))return other
  return same
}
// Measure both the direct cost of the second attack and the opportunity
// cost of leaving the partner's best alternative threat untouched.
export function estimate(P,s,first,partner,alternate,mode,left=residual(P,first)){
  const {u,t,f}=first
  const value=alternate?.value??0
  let taken=f.taken,loss=f.loss,damage=f.dealt,kill=f.kill,follow=0,switching=0
  let score=first.value,missed=0
  for(const [hp,p] of left){
    let second
    if(hp){
      const rival={...t,hp}
      const units=s.units.map(v=>v===t?rival:v===u?{...v,mp:0,acted:true}:v)
      const board=Object.create(s,{units:{value:units,enumerable:true}})
      second=shot(P,board,partner.u,rival,first.priority)
    }
    const next=select(second,alternate,mode)
    if(!next)continue
    taken+=p*next.f.taken
    loss+=p*next.f.loss
    score+=p*next.value
    if(next===alternate){
      switching+=p
    }else{
      follow+=p
      damage+=p*next.f.dealt
      kill+=p*next.f.kill
      missed+=p*value
    }
  }
  return {score:score-.6*missed,damage,kill:Math.min(1,kill),taken,loss,follow,switching,missed}
}

// Cap the expensive distribution work to two target groups and three
// distinct shooters per target. Every ordered pair in this pool is tried.
export function plan(P,s,mode){
  const shots=options(P,s)
  const groups=[...Map.groupBy(shots,h=>h.t).values()].filter(g=>g.length>=2).slice(0,2)
  let best
  for(const group of groups){
    const pool=group.slice(0,3)
    for(const first of pool){
      const left=residual(P,first)
      const withheld=reserve(shots,first.u,first.t)
      for(const partner of pool){
        if(first===partner)continue
        const alternate=reserve(shots,partner.u,first.t)
        const q=estimate(P,s,first,partner,alternate,mode,left)
        const score=q.score-.6*(withheld?.value??0)
        if(q.kill<.5||score<8||best&&score<=best.score)continue
        best={...q,score,action:action(first),partner:partner.u.id,
          target:first.t.id,hp:first.t.hp,left,firstKill:first.f.kill,
          alternative:alternate?.t.id??null,withheld:withheld?.t.id??null}
      }
    }
  }
  return best
}
export function follow(P,s,opening,mode){
  const shots=options(P,s,opening.partner)
  const same=shots.find(t=>t.t.id===opening.target)
  const other=shots.find(t=>t.t.id!==opening.target&&t.priority.threat)
  const h=select(same,other,mode)
  return h&&action(h)
}
export function volley(P,ctx,base,record,mode){
  return live=>{
    if(live.round<firstRound||!P.townLimits(live).actions)return base(live)
    let opening,driver,count=0
    return {next(v=live){
      if(!driver&&count<2){
        const s=P.v4Visible(v)
        const first=!count
        if(first)opening=plan(P,s,mode)
        const a=first?opening?.action:follow(P,s,opening,mode)
        if(a){
          const why=first?'opening':a.target===opening.target?'finish':'redirect'
          record({stage:'volley',mode,round:v.round,why,...(first?opening:{action:a})})
          ctx.notify({stage:'volley',why,round:v.round,action:a})
          count++
          return a
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function controller(mode){
  if(!arms.includes(mode))throw Error('Unknown volley mode')
  return (M,ctx,base,record)=>{
    const pair=volley(masked(visible(M)),ctx,base,record,mode)
    return tactic(M,ctx,pair,'rush')
  }
}
