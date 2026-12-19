// Shared public observation at the first command of round five. Do not
// inspect a runner's memory, a future roll, or the hidden combat stream.
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {look} from './mistvale-evolution-inlet-grid-view.mjs'

const total=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const count=(xs,f)=>xs.filter(f).length
const price=(E,s,cost)=>total(Object.entries(cost),([k,n])=>n*(k==='gold'?1:E.prices(s,k).buy))
const active=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const wall=(M,u)=>['line','armor'].includes(M.formation(u))
const powerful=r=>Math.max(0,...r.attacks.map(a=>a.damage*a.strikes))
const nearest=(xs,f,cap=80)=>Math.min(cap,...xs.map(f))
const mark=x=>Number(!!x)

export function offers(M,v){
  const result={}
  for(const key of ['guild','line']){
    const driver=release(M,{notify(){}},()=>({next(){}}),()=>{},plans[key])
    result[key]=driver(v).next(v)??null
  }
  return result
}
function matchup(M,candidate,targets){
  if(!targets.length)return 0
  const f=(attacker,t)=>Math.max(...M.stats(attacker).attacks.map(w=>M.matchup(w,t)))
  return total(targets,u=>f(candidate,u)-f(u,candidate))/targets.length
}
function description(M,s,prefix,action,heroes,targets){
  const hero=action?.kind==='hireHero'?heroes.find(t=>t.id===action.hero):null
  const type=action?.kind==='recruit'?action.type:hero?.type
  const unit=type?M.twilightUnit(s,{type,side:0}):null
  // Use the rank of the offered class, never its random hero variation.
  const r=unit?M.baseRank(unit):null
  const cost=hero?price(M.economy,s,hero.cost):r?.cost??0
  const op=action?.op
  return Object.fromEntries(Object.entries({
    move:mark(action?.kind==='move'),unit:mark(unit),hero:mark(hero),idle:mark(!action),
    sell:mark(op==='sell'),buy:mark(op==='buy'),build:mark(op==='build'||op==='upgrade'),
    cost,cashAfter:s.gold[0]-(hero?.cost.gold??r?.cost??0),
    front:mark(unit&&wall(M,unit)),heal:r?.heal??0,reach:r?.reach??0,speed:r?.mp??0,
    strike:r?powerful(r):0,advantage:unit?matchup(M,unit,targets):0
  }).map(([k,t])=>[prefix+'_'+k,t]))
}
export function inspect(M,v){
  const x=look(M,v,'enlist')
  if(!x)return null
  const s=M.v4Visible(v),E=M.economy
  const own=s.units.filter(u=>!u.side&&active(u)),lord=own.find(u=>u.type==='leader')
  const visible=s.units.filter(u=>u.side&&active(u)&&(!s.fog||M.explored(s,u)))
  const fronts=own.filter(u=>wall(M,u)),back=own.filter(u=>u!==lord&&M.stats(u).reach>1)
  const cover=u=>fronts.some(t=>t!==u&&M.distance(t,u)===1)
  const medics=own.filter(u=>M.stats(u).heal>0)
  const heroes=M.heroOffers(v).filter(t=>!t.hired)
  const preview=offers(M,v)
  const stock=M.ecoStock(s,0)
  const shortage=t=>total(Object.entries(t.cost),([k,n])=>k==='gold'?Math.max(0,n-s.gold[0]):
    Math.max(0,n-stock[k])*E.prices(s,k).buy)
  const stats={
    hall:mark(E.has(s,0,'hall')),market:mark(E.has(s,0,'market')),academy:mark(E.has(s,0,'academy')),
    heroes:count(own,u=>u.hero&&u!==lord),affordable:count(heroes,t=>!t.reason),
    shortfall:nearest(heroes,shortage),cheapest:nearest(heroes,t=>price(E,s,t.cost)),
    injured:count(own,u=>u.hp<.7*M.stats(u).hp),walls:fronts.length,medics:medics.length,
    shelteredBack:count(back,cover),restoredWall:count(fronts,u=>medics.some(t=>t!==u&&M.distance(u,t)===1)),
    quick:count(own,u=>M.stats(u).mp>=7),far:count(own,u=>M.stats(u).reach>=3),
    powerNow:total(own,u=>powerful(M.stats(u))),enemyPower:total(visible,u=>powerful(M.stats(u))),
    potionStock:s.bag?.potion??0,windStock:s.bag?.tailwind??0,
    ...description(M,s,'guild',preview.guild,heroes,visible),
    ...description(M,s,'line',preview.line,heroes,visible)
  }
  for(const [k,t] of Object.entries(stats)){
    if(!Number.isFinite(t))throw Error('Invalid public draft observation '+k)
    stats[k]=Number(t.toFixed(5))
  }
  return {x,stats,preview}
}
