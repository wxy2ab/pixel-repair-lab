// Call inside the active public view. Never enter another observer, invoke a
// live controller, advance the engine's turn or resolve a stochastic event.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

const arms=['base','guild','line']
const materials=['wood','stone','metal','gem','crystal']
const round=n=>Number(n.toFixed(6))
const hasLord=v=>v.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)
const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)

// strategyFork omits all three private streams before cloning. Remove the
// config seed by descriptor first, even when it is a throwing accessor.
// Detached config identity keeps virtual movement off the arena overlay.
function copy(M,v){
  const view=M.v4Visible(v)
  if(view===v)throw Error('Expected a separate observer view')
  const fields=Object.getOwnPropertyDescriptors(view.config)
  fields.seed={value:0,enumerable:true,writable:true,configurable:true}
  view.config=Object.defineProperties({},fields)
  const s=M.strategyFork(view,0)
  if(s===v||s.config===v.config||s.units===v.units||s.eco===v.eco)
    throw Error('Expected a private position')
  return s
}

// R1-R4 have a common V13.12 opening. Its only persistent planner state
// belongs to V13.8 and is updated on turn construction, before next().
export function remember(M,v,memory){
  if(v.side!==0||v.round<1||v.round>4||!Number.isInteger(v.round)||!hasLord(v))
    throw Error('Expected a live R1-R4 opening')
  if(v.round>1&&(memory.round!==v.round-1||memory.seat!==v.seat||memory.chapter!==v.chapter))
    throw Error('Missing common prefix')
  if(!M.v138Turn(copy(M,v),{...M.v138Model,memory}))throw Error('Cannot reconstruct strategy')
  return memory
}

function wallet(M,s,prices){
  const stock=M.ecoStock(s,0)
  return {cash:s.gold[0],wealth:materials.reduce((z,k)=>z+stock[k]*prices[k],s.gold[0]),
    used:M.townCounts(s).actions,free:M.recruitCells(s).length}
}
function roles(M,s,extra){
  const own=s.units.filter(u=>!u.side&&alive(u))
  const guards=own.filter(u=>wall(M,u)),healers=own.filter(u=>M.stats(u).heal>0)
  const shots=own.filter(u=>M.stats(u).reach>=2)
  const near=(u,others)=>others.some(t=>t!==u&&M.distance(u,t)===1)
  // A hero's public type is known. Its rolled stats are not. For the
  // reinforcement counts only, classify the unmodified base type.
  const r=extra&&M.baseRank(extra)
  return {guards:guards.length+Number(!!extra&&wall(M,extra)),
    healers:healers.length+Number(!!r&&r.heal>0),shooters:shots.length+Number(!!r&&r.reach>=2),
    screened:shots.filter(u=>near(u,guards)).length,sustained:guards.filter(u=>near(u,healers)).length}
}

// Only a preparatory, visible move can clear a castle cell. Keep fog
// fixed. Do not credit encounters, site captures, loot or new sightings.
function clearCell(M,s,a){
  const u=s.units.find(t=>t.id===a.id&&!t.side),map=M.mapOf(s)
  if(!u||a.z||s.units.some(t=>same(a,t)))return false
  const p=M.moves(s,a.id,false).find(t=>same(a,t))
  const known=q=>!q.z&&(!s.fog||M.explored(s,q))
  if(!p||!known(p)||!p.path?.length||!p.path.every(known)||p.cost>u.mp)return false
  const layout=map.economy
  if(map.tiles[p.y][p.x]==='v'||M.wildAt(s,p)||M.defensePreview?.(s,u,p)||
     same(p,map.treasure)||map.loot?.some(t=>same(p,t))||
     layout.sources.some(t=>same(p,t))||layout.plots.some((t,i)=>same(p,t)&&s.eco.sites[i]))return false
  u.x=p.x;u.y=p.y;u.mp-=p.cost
  const caches=s.eco.caches??[],i=caches.findIndex(t=>same(t,p))
  if(i>=0){
    const [cache]=caches.splice(i,1)
    M.ecoStock(s,0)[cache.type]+=cache.amount
  }
  return true
}

function recruit(M,s,a){
  const p=M.recruitCells(s).find(t=>same(t,a))
  if(!p||p.z||s.fog&&!M.explored(s,p)||!M.recruitTypes(s).includes(a.type))return false
  const u={x:p.x,y:p.y,z:0,type:a.type,side:0}
  const cost=M.stats(M.twilightUnit(s,u)).cost
  if(!(cost<=s.gold[0]))return false
  s.gold[0]-=cost
  M.spawn(s,u,true)
  return true
}
function economy(M,s,a){
  if(!['build','upgrade','sell','buy','craft'].includes(a.op))return false
  const q=M.economy.quote(s,a)
  if(!q||q.p&&s.fog&&!M.explored(s,q.p)||q.unit?.side)return false
  return !!M.ecoAct(s,a,[])
}
function hero(M,s,a){
  const offer=M.heroOffers(s).find(t=>t.id===a.hero)
  if(!offer||offer.reason||!offer.cell||s.fog&&!M.explored(s,offer.cell))return null
  const stock=M.ecoStock(s,0)
  for(const [key,cost] of Object.entries(offer.cost)){
    if(key==='gold')s.gold[0]-=cost
    else stock[key]-=cost
  }
  // Price and slot are committed for the quote. No hero is spawned and
  // no further order may depend on its random traits.
  return M.twilightUnit(s,{side:0,type:offer.type,...offer.cell})
}

function probe(M,v,memory,arm){
  const s=copy(M,v),orders=[]
  const model={...M.v1312Model,memory:structuredClone(memory)}
  let fallback=null,stage,extra,stop='limit',applied=0
  const base=q=>{
    fallback??=orders.length
    return M.v1312Turn(q,model)
  }
  const ctx={fallback:base,notify:e=>{stage=e.stage}}
  const turn=arm==='base'?base(s):release(M,ctx,base,()=>{},plans[arm])(s)
  const prices=Object.fromEntries(materials.map(k=>[k,M.economy.prices(s,k).sell]))
  const before=wallet(M,s,prices),army=roles(M,s)
  for(let i=0;i<6;i++){
    stage=null
    const a=turn.next(s)
    if(!a){stop='none';break}
    orders.push(structuredClone(a))
    if(a.kind==='hireHero'){
      extra=hero(M,s,a)
      stop=extra?'hero':'unavailable'
      if(extra)applied++
      break
    }
    if(a.kind==='economy'){
      if(!economy(M,s,a)){stop='unavailable';break}
    }else if(a.kind==='recruit'){
      if(!recruit(M,s,a)){stop='unavailable';break}
    }else if(a.kind==='move'&&stage==='clear'){
      if(!clearCell(M,s,a)){stop='uncertain';break}
    }else{stop=a.kind;break}
    applied++
  }
  const after=wallet(M,s,prices),end=roles(M,s,extra)
  const count=fn=>orders.slice(0,applied).filter(fn).length
  const head=orders[0]?.kind
  const metrics={steps:applied,cut:+(orders.length>applied||stop==='limit'),
    delegate:fallback??-1,uncertain:+['unavailable','uncertain'].includes(stop),
    firstMove:+(head==='move'),firstBuild:+(orders[0]?.op==='build'),
    firstTrade:+['sell','buy'].includes(orders[0]?.op),firstRecruit:+(head==='recruit'),
    firstHero:+(head==='hireHero'),firstCombat:+['attack','skill','order'].includes(head),
    cash:after.cash,paid:before.cash-after.cash,cost:round(before.wealth-after.wealth),liquid:round(after.wealth),
    used:after.used-before.used,left:M.townLimits(s).actions-after.used,free:after.free-Number(!!extra),
    clear:count(a=>a.kind==='move'),trades:count(a=>a.op==='buy'||a.op==='sell'),
    built:count(a=>a.op==='build'||a.op==='upgrade'),hall:+!!M.economy.has(s,0,'hall'),
    recruits:count(a=>a.kind==='recruit'),heroes:+!!extra}
  for(const k in end)metrics[k]=end[k]-army[k]
  if(!Object.values(metrics).every(Number.isFinite))throw Error('Invalid preview metric')
  return {orders,applied,stop,fallback,metrics}
}
export function preview(M,v,memory){
  if(v.side!==0||v.round!==5||!hasLord(v)||!M.townLimits(v).actions||
    memory?.seat!==v.seat||memory.chapter!==v.chapter||memory.round!==4)
    throw Error('Expected a limited R5 turn with its own R4 memory')
  return Object.fromEntries(arms.map(arm=>[arm,probe(M,v,memory,arm)]))
}
export function features(result){
  const out={},base=result.base
  for(const arm of arms){
    const q=result[arm],prefix=arm+'/'
    for(const [k,n] of Object.entries(q.metrics))out[prefix+k]=n
    if(arm==='base')continue
    out[prefix+'sameFirst']=+(JSON.stringify(q.orders[0])===JSON.stringify(base.orders[0]))
    for(const k of ['paid','cost','used','free','guards','healers','shooters','heroes','recruits']){
      out[prefix+'delta'+k[0].toUpperCase()+k.slice(1)]=round(q.metrics[k]-base.metrics[k])
    }
  }
  if(!Object.values(out).every(Number.isFinite))throw Error('Invalid preview input')
  return out
}

// Browser-safe excerpts of the exact production recruitment drivers.
// Their original modules transitively import Node-only training code.
// Source-parity tests fail if any of these declarations changes.
// toll-position
const alive=t=>t.hp>0&&!t.guard&&!t.transport&&!t.z
const frontline=(P,t)=>['line','armor'].includes(P.formation(t))
function situation(P,v){
  const s=P.v4Visible(v),lord=s.units.find(t=>!t.side&&t.type==='leader'&&alive(t))
  if(!lord||s.phase!=='playing')return
  const units=s.units.filter(t=>alive(t)&&t!==lord&&(!s.fog||P.explored(s,t)))
  const foes=units.filter(t=>t.side).map(u=>({u,r:P.stats(u)}))
  const direct=foes.some(({u,r})=>P.distance(u,lord)<=r.mp+r.reach)
  return {s,lord,foes,direct,open:!P.townLimits(s).actions,friends:units.filter(t=>!t.side)}
}

// harbor-shield
function sector(P,b){
  const {s,foes,lord}=b,d=P.distance
  const approaching=foes.filter(({u,r})=>d(u,lord)<=r.reach+2*r.mp)
  const axes=approaching.map(({u})=>u)
  if(!axes.length)for(const t of P.v7Context(s).ranked)if(t.goal)axes.push(t.goal)
  const field=publicField(P,s)
  return {axes,field}
}

// delta-cover
const front=(P,u)=>['line','armor'].includes(P.formation(u))
// A new recruit must occupy a real, visible, vacant castle square.
// Test the actual directional protection from each candidate square.
function hire(P,v,b,heal){
  const {s,lord,friends}=b,d=P.distance
  const cells=P.recruitCells(v).filter(p=>!s.fog||P.explored(s,p))
  if(!cells.length)return
  const adjacent=friends.filter(u=>d(u,lord)===1)
  const shielded=adjacent.some(u=>front(P,u))
  if(shielded&&(!heal||adjacent.some(u=>P.stats(u).heal>0)))return
  const {axes}=sector(P,b)
  let best
  for(const p of cells)for(const type of P.recruitTypes(s)){
    const u=P.twilightUnit(s,{type,side:0,...p}),r=P.stats(u)
    if(shielded?!r.heal:!front(P,u))continue
    const guard={...u,hp:r.hp}
    const cover=axes.filter(t=>P.canScreen(t,lord,guard)).length
    const score=cover*20+(r.hp+2*(r.heal||0))/Math.max(1,r.cost)-.08*r.cost
    const action=P.v11Orders.pay(s,{kind:'recruit',type,...p},{gold:r.cost},28)
    if(action&&(!best||score>best.score))best={score,action}
  }
  return best?.action
}

// tideline-draft
const plans={guild:{role:'hero',until:12,keep:9},line:{role:'company',until:12,keep:9}}
const wall=(M,t)=>['armor','line'].includes(M.formation(t))
function value(r,cost,front,need){
  const shot=Math.max(...r.attacks.map(w=>w.strikes*w.damage+16*w.reach))
  return (shot+.75*r.hp+3*r.mp+4*(r.heal||0)+9*Number(!!r.mobility?.fly)+
    34*Number(need&&front)+15*Number(need&&r.heal>0))/(cost+2)**.83
}
function hall(M,b,v,q){
  const {s,friends,lord}=b,E=M.economy
  if(!E.has(s,0,'hall'))return M.v11Orders.build(s,'hall',1,1,q.keep)
  const need=!friends.some(t=>M.distance(t,lord)<4&&wall(M,t))
  const offers=M.heroOffers(v).filter(t=>!t.hired&&t.cell).map(t=>{
    const u=M.twilightUnit(s,{type:t.type,side:0}),r=M.baseRank(u)
    const cost=Object.entries(t.cost).reduce((n,[k,z])=>n+z*(k==='gold'?1:E.prices(s,k).buy),0)
    return {...t,score:value(r,cost,wall(M,u),need)}
  }).sort((a,b)=>b.score-a.score)
  for(const t of offers){
    const a={kind:'hireHero',hero:t.id}
    if(!t.reason&&s.gold[0]>=q.keep+t.cost.gold)return a
    if(t.reason){
      const trade=M.v11Orders.pay(s,a,t.cost,q.keep)
      if(trade?.kind==='economy')return trade
    }
  }
}
function company(M,b,v,q){
  const {s,lord,friends,foes}=b,d=M.distance
  const nearby=friends.filter(u=>d(lord,u)<6)
  if(nearby.length>=3&&nearby.filter(t=>wall(M,t)).length*3<nearby.length){
    const a=hire(M,v,b,true)
    if(a)return a
  }
  const cells=M.recruitCells(v).filter(p=>!s.fog||M.explored(s,p))
  if(!cells.length)return
  const goal=foes.map(t=>t.u).sort((a,b)=>d(lord,a)-d(lord,b))[0]??M.v7Context(s).ranked.find(t=>t.goal)?.goal??lord
  const options=[]
  for(const type of M.recruitTypes(s)){
    const u=M.twilightUnit(s,{side:0,type}),r=M.stats(u)
    if(r.reach<2)continue
    const score=value(r,r.cost,wall(M,u),false)+.65*r.reach
    options.push({type,score,cost:r.cost})
  }
  const position=p=>-2*d(p,goal)+3*nearby.filter(u=>wall(M,u)&&d(p,u)===1).length
  cells.sort((a,b)=>position(b)-position(a))
  for(const {type,cost} of options.sort((a,b)=>b.score-a.score)){
    const a=M.v11Orders.pay(s,{kind:'recruit',type,...cells[0]},{gold:cost},q.keep)
    if(a)return a
  }
}
function enlist(M,ctx,base,record,q){
  return live=>{
    const {round}=live
    if(round<5||round>q.until||!M.townLimits(live).actions)return base(live)
    let controller,n=0,added=0
    return {next(v=live){
      if(!controller&&added<2&&n++<8){
        const b=situation(M,v)
        if(b&&!b.direct&&b.friends.length<19&&M.recruitCells(v).length){
          const action=q.role==='hero'?hall(M,b,v,q):company(M,b,v,q)
          if(action){
            if(action.kind!=='economy')added++
            ctx.notify({stage:'conversion',round,action,why:q.role,cash:b.s.gold[0],strength:b.friends.length})
            return action
          }
        }
      }
      controller??=base(v)
      return controller.next(v)
    }}
  }
}

// tideline-gate
function clear(M,v){
  if(M.recruitCells(v).length||M.atCapacity?.(v))return
  const b=situation(M,v)
  if(!b||b.direct)return
  const {s,lord,foes,friends}=b,{tiles,safe}=publicField(M,s),d=M.distance
  if(!safe(lord)||tiles[lord.y][lord.x]!=='k')return
  const goal=M.v7Context(s).ranked.find(t=>t.goal)?.goal
  let best
  for(const u of friends){
    if(u.guard||u.acted||!u.mp||d(u,lord)!==1||tiles[u.y][u.x]!=='c')continue
    const r=M.stats(u)
    for(const p of M.moves(v,u.id,false)){
      if(p.z||!p.cost||!safe(p)||d(p,lord)<2||!p.path.every(safe))continue
      if(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
      if(foes.some(t=>d(p,t.u)<=t.r.reach+t.r.mp))continue
      const cover=M.evasion(s,{...u,x:p.x,y:p.y})
      const advance=goal?d(u,goal)-d(p,goal):0
      const guarded=foes.some(t=>M.canScreen(t.u,lord,u))
      const support=friends.filter(t=>u!==t&&d(t,p)===1).length
      const score=3*advance+.18*cover+1.8*support+1.2*r.reach-12*guarded-.4*p.cost
      if(!best||score>best.score)best={score,action:M.v11Orders.move(u,p)}
    }
  }
  return best?.action
}
function release(M,ctx,base,record,q){
  const recruit=enlist(M,ctx,base,record,q)
  return live=>{
    const round=live.round
    if(round<5||round>q.until||!M.townLimits(live).actions)return base(live)
    let driver,freed=false
    return {next(v=live){
      if(!driver&&!freed){
        const action=clear(M,v)
        if(action){
          freed=true
          ctx.notify({stage:'clear',round,action,why:q.role})
          return action
        }
      }
      if(!driver&&freed)record({round,open:M.recruitCells(v).length})
      driver??=recruit(v)
      return driver.next(v)
    }}
  }
}
