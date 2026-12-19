// Price both round-five programmes on separate public copies. Use only
// commands that can be evaluated without combat, a turn change or new fog.
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'

export const routes=['guild','line']
const active=u=>!u.guard&&!u.transport&&!u.z&&u.hp>0
const wall=(M,u)=>['line','armor'].includes(M.formation(u))
const total=(ts,f)=>ts.reduce((s,t)=>s+f(t),0)
const count=(ts,f)=>ts.filter(f).length
const fix=n=>Number(n.toFixed(5))
function purses(M,s,prices){
  const stock=M.ecoStock(s,0)
  const funds=Object.entries(prices).reduce((sum,[k,p])=>sum+stock[k]*p,s.gold[0])
  return {cash:s.gold[0],funds,actions:M.townCounts(s).actions}
}
function execute(M,s,a){
  if(a.kind==='move'){
    // Project the occupied hex and the known cache on that hex. Do not
    // reveal more fog, resolve site combat, or simulate random pickups.
    const u=s.units.find(t=>!t.side&&t.id===a.id)
    if(!u||s.fog&&!M.explored(s,a)||s.units.some(t=>!M.distance(a,t)))return false
    Object.assign(u,{x:a.x,y:a.y,mp:0})
    const piles=s.eco.caches??[]
    const j=piles.findIndex(p=>!M.distance(p,u))
    if(j>=0){
      const [{type,amount}]=piles.splice(j,1)
      M.ecoStock(s,0)[type]+=amount
    }
    return true
  }
  if(a.kind==='economy'&&['build','sell','buy','upgrade'].includes(a.op))
    return !!M.ecoAct(s,a,[])
  if(a.kind==='hireHero')return !!M.heroAct(s,a,[])
  if(a.kind!=='recruit'||!M.recruitTypes(s).includes(a.type))return false
  const p=M.recruitCells(s).find(p=>!M.distance(p,a))
  if(!p||s.fog&&!M.explored(s,p))return false
  const unit={x:p.x,y:p.y,z:p.z??0,type:a.type,side:0}
  const cost=M.stats(M.twilightUnit(s,unit)).cost
  if(s.gold[0]<cost)return false
  s.gold[0]-=cost
  M.spawn(s,unit,true)
  return true
}
function roles(M,s,units,targets){
  const guards=units.filter(t=>wall(M,t)),healers=units.filter(t=>M.stats(t).heal>0)
  const adjacent=(t,others)=>others.some(u=>t!==u&&M.distance(t,u)===1)
  return {
    bodies:units.length,guards:guards.length,medics:healers.length,
    shots:count(units,t=>M.stats(t).reach>=2),
    screened:count(units,t=>M.stats(t).reach>=2&&adjacent(t,guards)),
    sustained:count(guards,t=>adjacent(t,healers)),
    hp:total(units,t=>t.hp),healing:total(healers,t=>M.stats(t).heal),
    speed:total(units,t=>M.stats(t).mp),
    power:total(units,t=>Math.max(0,...M.stats(t).attacks.map(a=>a.damage*a.strikes))),
    pressured:count(units,t=>targets.some(e=>M.distance(t,e)<=M.stats(e).mp+M.stats(e).reach))
  }
}
export function project(M,v,k){
  if(!routes.includes(k)||v.round!==5||v.side!==0)throw Error('Invalid procurement window')
  const s=M.strategyFork(v,0)
  s.config.seed=0
  const names=['wood','stone','gem','metal','crystal']
  const prices=Object.fromEntries(names.map(key=>[key,M.economy.prices(s,key).sell]))
  const before=purses(M,s,prices)
  const own=()=>s.units.filter(t=>active(t)&&!t.side)
  const foes=s.units.filter(t=>active(t)&&t.side&&(!s.fog||M.explored(s,t)))
  const start=roles(M,s,own(),foes)
  const drive=release(M,{notify(){}},()=>({next(){}}),()=>{},plans[k])
  const turn=drive(v),orders=[]
  let failed=0
  for(let i=0;i<9;i++){
    const a=turn.next(i?s:v)
    if(!a)break
    if(!execute(M,s,a)){failed=1;break}
    orders.push(a)
  }
  const after=purses(M,s,prices),end=roles(M,s,own(),foes)
  const metrics={failed,cash:after.cash,paid:before.cash-after.cash,cost:before.funds-after.funds,
    liquid:after.funds,used:after.actions-before.actions,left:M.townLimits(s).actions-after.actions,
    free:M.recruitCells(s).length,clear:count(orders,a=>a.kind==='move'),
    traded:count(orders,a=>a.op==='buy'||a.op==='sell'),
    hall:Number(M.economy.has(s,0,'hall')),heroes:count(orders,a=>a.kind==='hireHero')}
  for(const k of Object.keys(start))metrics[k]=fix(end[k]-start[k])
  if(!Object.values(metrics).every(Number.isFinite))throw Error('Invalid projection')
  return {orders,metrics}
}
export function preview(M,v){
  return Object.fromEntries(routes.map(k=>[k,project(M,v,k)]))
}
