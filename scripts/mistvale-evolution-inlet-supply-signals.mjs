// Reconsider the first extra reinforcement on this turn. Probe only on a
// public copy through deterministic preparation orders, stopping *before*
// any recruitment, combat or new observations.
import {situation} from './mistvale-evolution-toll-position.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'

function offer(M,v,arm){
  const s=M.strategyFork(v,0),orders=[]
  s.config.seed=0
  const turn=release(M,{notify(){}},()=>({next(){}}),()=>{},plans[arm])(v)
  for(let j=0;j<9;j++){
    const a=turn.next(j?s:v)
    if(!a)break
    orders.push(a)
    if(a.kind==='move'){
      const u=s.units.find(t=>!t.side&&t.id===a.id)
      if(!u||s.fog&&!M.explored(s,a)||s.units.some(t=>!M.distance(a,t)))break
      Object.assign(u,{x:a.x,y:a.y,mp:0})
      const piles=s.eco.caches??[],i=piles.findIndex(p=>!M.distance(p,u))
      if(i>=0){
        const [p]=piles.splice(i,1)
        M.ecoStock(s,0)[p.type]+=p.amount
      }
    }else if(a.kind==='economy'){
      if(!['sell','buy','build','upgrade'].includes(a.op)||!M.ecoAct(s,a,[]))break
    }else if(a.kind==='recruit'||a.kind==='hireHero'){
      const hero=a.kind==='hireHero'?M.heroOffers(s).find(t=>t.id===a.hero):null
      const cell=hero?.cell??a
      if(s.fog&&!M.explored(s,cell))break
      const u=M.twilightUnit(s,{type:hero?.type??a.type,side:0,x:cell.x,y:cell.y,z:0})
      const r=hero?M.baseRank(u):M.stats(u)
      return {orders,cell,r,u,balance:s.gold[0]-(hero?.cost.gold??r.cost)}
    }else break
  }
  return {orders,balance:s.gold[0]}
}
const wall=(M,u)=>['line','armor'].includes(M.formation(u))
export function observe(M,v,arm){
  if(v.side!==0||v.round<6||v.round>12||!Object.hasOwn(plans,arm))throw Error('Invalid dispatch')
  const b=situation(M,v)
  if(!b)return {orders:[],x:{absent:1}}
  const {s,lord,friends,foes,direct}=b,d=M.distance
  const {orders,r,u,cell,balance}=offer(M,v,arm)
  const danger=t=>Math.min(8,...foes.map(e=>Math.ceil((d(t,e.u)-e.r.reach)/Math.max(1,e.r.mp))))
  const engaged=friends.filter(t=>danger(t)<=1)
  const urgent=engaged.filter(t=>t.hp*2<=M.stats(t).hp)
  // With no immediate contact, look at the foremost contingent. The gap
  // is a lower bound in hexes, not a claim about a path in unexplored fog.
  const forward=Math.max(0,...friends.map(t=>d(t,lord)))
  const front=engaged.length?friends.filter(t=>danger(t)<=2):friends.filter(t=>d(t,lord)>=forward-3)
  const ready=t=>t.hp*2>M.stats(t).hp
  const guards=front.filter(t=>wall(M,t)&&ready(t))
  const meds=front.filter(t=>M.stats(t).heal>0&&ready(t))
  const shots=front.filter(t=>M.stats(t).reach>=2)
  const exposed=shots.filter(t=>!guards.some(g=>t!==g&&d(t,g)<=2))
  const unsupported=guards.filter(t=>!meds.some(g=>t!==g&&d(t,g)<=2))
  const arrival=r&&front.length?Math.max(1,Math.min(...front.map(t=>
    Math.ceil((d(t,cell)-r.reach)/Math.max(1,r.mp))))):0
  const x={cash:s.gold[0],income:M.income(s,0),kits:(s.bag?.potion??0)+(s.bag?.elixir??0),
    direct:+direct,engaged:engaged.length,urgent:urgent.length,front:front.length,
    guards:guards.length,meds:meds.length,shots:shots.length,exposed:exposed.length,
    unsupported:unsupported.length,forward,arrival,balance,available:+!!r,steps:orders.length,
    guard:+!!(u&&wall(M,u)),healer:+(r?.heal>0),ranged:+(r?.reach>=2)}
  if(!Object.values(x).every(Number.isFinite))throw Error('Non-finite dispatch signal')
  return {orders,x}
}
