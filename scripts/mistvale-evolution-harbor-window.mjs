// Plan at the level of one opposing army. Only known nearby firing cells
// get a combat forecast. Extended movement is for pricing, never execution.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {front,convoy} from './mistvale-evolution-harbor-front.mjs'
import {escort,sector} from './mistvale-evolution-harbor-shield.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'

// One shared shopping list. Charge the bid for stock taken from production
// and the ask for extra copies. All real trades are quoted again.
export function quote(M,s,shopping){
  const E=M.economy,demand={},used={},stock=M.ecoStock(s,0)
  for(const name of shopping){
    if(E.recipes[name]){
      used[name]=(used[name]??0)+1
      if(used[name]<=(s.bag[name]??0))continue
    }
    const r=E.recipes[name]??E.courses[name]
    if(!E.has(s,0,r.need,r.branch,r.level))return Infinity
    for(const [k,n] of Object.entries(r.cost))demand[k]=(demand[k]??0)+n
  }
  let cost=demand.gold??0
  for(const [k,n] of Object.entries(demand)){
    if(k==='gold')continue
    const p=E.prices(s,k),local=Math.min(stock[k],n)
    cost+=local*p.sell+(n-local)*p.buy
  }
  return cost
}

// Accumulate damage up to the target's current HP. Miss compensation
// resets between exchanges. No access to the game's future random words.
export function lethal(M,hp,weapons){
  let mass=new Float64Array(hp+1)
  mass[0]=1
  for(const w of weapons){
    let miss=new Float64Array(hp+1)
    for(let i=0;i<w.strikes;i++){
      const next=new Float64Array(hp+1),failed=new Float64Array(hp+1)
      const hit=w.chance/100,after=M.followup(w.chance)/100
      const crit=(w.crit??0)/100,prec=(w.precision??0)/100
      next[hp]=mass[hp]+miss[hp]
      for(let j=0;j<hp;j++){
        if(!mass[j]&&!miss[j])continue
        const landed=mass[j]*hit+miss[j]*after
        failed[j]=mass[j]*(1-hit)+miss[j]*(1-after)
        next[Math.min(hp,j+w.damage)]+=landed*(1-crit-prec)
        if(crit)next[Math.min(hp,j+w.critDamage)]+=landed*crit
        if(prec)next[Math.min(hp,j+w.precisionDamage)]+=landed*prec
      }
      mass=next;miss=failed
    }
    for(let j=0;j<=hp;j++)mass[j]+=miss[j]
  }
  return Math.min(1,mass[hp])
}

function profile(M,s,u){
  const training={...u.training},trained={...u,training},needs=[]
  const offer=k=>Number.isFinite(quote(M,s,[k]))
  if(!training.skill&&offer('flurry')){training.skill='flurry';needs.push('flurry')}
  if((!u.gear||u.gear==='boots')&&offer('prism')){trained.gear='prism';needs.push('prism')}
  if(trained.gear==='prism'&&!training.temper&&offer('temper')){training.temper=true;needs.push('temper')}
  if(!u.tonic&&offer('hawkbrew')){trained.tonic={item:'hawkbrew',until:s.round+1};needs.push('hawkbrew')}
  return {trained,needs}
}
function rays(M,c,u,v,field){
  const {s,range}=c,r=range.get(u),d=M.distance
  if(!field.safe(u)||d(u,v)>u.mp+2*r.mp+r.reach)return []
  const probe={...u,mp:u.mp+2*r.mp}
  const choices=new Map()
  const {trained,needs}=profile(M,s,u)
  const variants=[{unit:u,need:[]}]
  if(needs.length)variants.push({unit:trained,need:needs})
  for(const p of M.routes(s,probe,null,false,field.safe).values()){
    const gap=d(p,v)
    if(gap>r.reach||!gap||!field.safe(p)||!M.canStand(s,p,u)||!M.sight(s,p,v,field.tiles))continue
    if(p.cost&&(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)))continue
    const n=Math.max(0,Math.ceil((p.cost-u.mp)/r.mp))
    if(n>2)continue
    for(const {unit,need} of variants){
      const at={...unit,x:p.x,y:p.y},costs=[...need,...Array(n).fill('elixir')]
      for(const w of M.stats(at).attacks){
        if(w.reach<gap)continue
        const f=M.forecast(s,at,v,w)
        const strength=M.expected(f.attacker)-.25*M.expected(f.defender)
        const k=n+'/'+need.length
        if(choices.has(k)&&choices.get(k).strength>=strength)continue
        choices.set(k,{id:u.id,cell:p.x+'/'+p.y,weapon:f.attacker,strength,costs,
          survival:1-M.exchangeOdds(at,v,f).loss})
      }
    }
  }
  return [...choices.values()]
}

export function opportunity(M,c,aim){
  const {s,chief}=c,v=aim.t.lord,d=M.distance
  const others=c.ranked.filter(t=>t.side!==aim.t.side&&t.goal)
  const risks=others.map(t=>t.units.some(u=>d(u,chief)<=2*c.range.get(u).mp+c.range.get(u).reach))
  const exposed=risks.filter(Boolean).length
  const reserve=others.length?12+18*exposed:0
  const funds=M.v11Orders.funds(s)
  const result={funds,reserve,exposed,others:others.length,seen:!!v,probability:0,cost:0,shooters:[]}
  if(!v||v.gear==='phoenix')return result
  const field=publicField(M,s)
  if(!field.safe(v))return result
  const edges=aim.force.flatMap(({u})=>rays(M,c,u,v,field))
  function offer(a,b,horn=false){
    const costs=horn?[...a.costs,'skyhorn']:b?[...a.costs,...b.costs]:a.costs
    const cost=quote(M,s,costs)
    if(cost>funds-reserve)return
    const shots=b?[a,b]:[a]
    // Retaliation can end the chain. This is a conservative ranking proxy,
    // not a calibrated probability of the final match or a command queue.
    const survival=shots.reduce((p,t)=>p*t.survival,1)
    const probability=lethal(M,v.hp,shots.map(t=>t.weapon))*survival
    if(probability>result.probability||probability===result.probability&&cost<result.cost)
      Object.assign(result,{probability,cost,shooters:shots.map(t=>t.id)})
  }
  for(const [i,a] of edges.entries()){
    offer(a)
    offer(a,a,true)
    for(const b of edges.slice(i+1))if(a.id!==b.id&&a.cell!==b.cell)offer(a,b)
  }
  return result
}

export function dispatch(x){
  if(!x.others)return 'attack'
  if(x.probability>=.47+.12*Math.min(2,x.exposed))return 'attack'
  if(x.exposed||x.seen)return 'guard'
  return 'scout'
}
export function window(M,ctx,{intent},record=()=>{},early=false){
  const P=masked(visible(M))
  const plan={start:early?2:5,fire:6,span:3,size:early?2:3,gate:early?13:9,axis:early?1:0}
  const assault=convoy(P,ctx,intent,plan,record),base=truce(M,ctx,intent,()=>'base')
  return live=>{
    const round=live.round
    if(round<plan.start||round>9||M.townLimits(live).actions)return base(live)
    if(round<5)return assault(live)
    const initial=situation(P,live)
    if(!initial)return base(live)
    const c=P.v7Context(initial.s),aim=front(P,c,null,plan)
    if(!aim)return base(live)
    const x=opportunity(P,c,aim),mode=round===5?'prepare':dispatch(x)
    let driver,n=0
    const moved=new Set()
    const {item,craft,build,lesson}=P.v11Orders
    function defend(v){
      const b=situation(P,v)
      if(!b)return
      const {s,lord}=b
      if(b.direct)return
      const team=P.v7Context(s),target=front(P,team,null,plan)
      if(!target)return
      const buy=(!lord.gear&&(P.usable(s,lord,'cloak')?item(lord,'cloak','equip'):craft(s,'cloak')))||
        lesson(s,lord,'vigor')||build(s,'sanctum',4,1)
      if(buy)return buy
      if(mode==='guard'||x.exposed){
        const action=escort(P,b,sector(P,b),moved)
        if(action){moved.add(action.id);return action}
      }
      if(mode!=='guard'){
        for(const {u} of target.force){
          if(!u.mp||moved.has(u.id))continue
          moved.add(u.id)
          const a=approach(P,v,team,u,target.goal,mode==='scout'?5:plan.gate,plan.axis)
          if(a)return a
        }
      }
      const pool=s.commands?.[0]
      if(pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&P.recipients(s,lord.id,'ward').length)
        return {kind:'order',order:'ward',id:lord.id}
      return {kind:'end'}
    }
    return {next(v=live){
      if(!driver){
        if(!n)record({stage:'window',round,mode,...x})
        if(mode==='attack'||round>=9)driver=assault(v)
        else if(n++<25){
          const a=defend(v)
          if(a){ctx.notify({stage:'harbor',reason:mode,round,action:a});return a}
        }
        driver??=base(v)
      }
      return driver.next(v)
    }}
  }
}
