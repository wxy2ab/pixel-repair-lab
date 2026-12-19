// A causal alternative to committing at the first economy command.
// Each program may compete once, at its first executable substitution.
// Declining an offer leaves the unedited controller and its cursor intact.
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {proposal,opening,horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {candidates,reward} from './mistvale-evolution-horizon-learn.mjs'

export function describe(arm,f,round,players){
  const x={round,players}
  if(arm==='line'||arm==='escort')return {...x,balance:+(f.reason==='balance'),
    incoming:f.incoming,front:f.before.front,bow:f.before.bow,magic:f.attackMagic,
    guards:f.screen,cash:f.gold-f.cost,complete:+f.complete}
  if(arm==='hire')return {...x,guards:f.screens,shooters:f.shooters,saving:f.saving,
    reserve:f.reserve,heal:f.heal,power:f.power,guard:+f.guard,reach:f.reach}
  if(arm==='growth'||arm==='reserve')return {...x,cash:f.goldAfter,
    saved:f.goldAfter-f.originalGoldAfter,supply:+(f.reason==='supply'),
    missing:f.missing,shortfall:f.shortfall??0,payback:f.payback??0,gain:f.gain??0}
  const {before:b,after:a}=f
  return {...x,cover:a.cover-b.cover,block:a.block-b.block,fire:a.attack-b.attack,
    safer:b.exposure-a.exposure,company:a.company,screen:a.protects+a.screened,
    team:a.cooperation-b.cooperation,total:f.gain}
}

export function pickOffer(model,offers){
  let best=null,score=0
  for(const {arm,x} of offers){
    const rule=model.rules[arm]
    if(!rule)continue
    let {value}=rule
    if(rule.feature){
      if(!Number.isFinite(x[rule.feature]))throw Error('Missing offer field')
      value=x[rule.feature]<=rule.threshold?rule.low:rule.high
    }
    if(value>score){best=arm;score=value}
  }
  return best
}

// An unaccepted opportunity consumes no order. Once accepted, the next
// commands are exactly those of a normal three-edit horizon controller.
export function offerTurn(M,previous,live,model,spec,notify){
  const {memory}=model,{round,chapter,seat}=live
  let state=memory.offers
  if(!state||state.chapter!==chapter||state.seat!==seat||state.round>round){
    state=memory.offers={chapter,seat,seen:[],started:false}
    delete memory.horizon
  }
  state.round=round
  const continuePlan=v=>horizonTurn(M,previous,v,model,{version:4,tree:{arm:state.arm}},notify)
  if(state.arm)return continuePlan(live)
  let driver=adaptiveDriver(M,previous,live,model,()=>0)
  return {next(v=live){
    if(v.side||v.round!==round||v.chapter!==chapter||v.seat!==seat||v.phase!=='playing')return null
    if(state.arm){
      driver??=continuePlan(v)
      return driver.next(v)
    }
    const original=driver.next(v)
    if(!original||!v.units.some(u=>!u.side&&u.hp>0&&u.type==='leader'))return original
    if(!state.started){
      if(!opening(M,v,original))return original
      state.started=true
    }
    const offers=[]
    for(const arm of spec.arms){
      if(state.seen.includes(arm))continue
      const option=proposal(M,v,original,arm,0)
      if(!option)continue
      state.seen.push(arm)
      offers.push({arm,...option,x:describe(arm,option.features,round,v.gold.length)})
    }
    if(!offers.length)return original
    const arm=pickOffer(spec,offers)
    notify?.({kind:'consider',round,offers:offers.map(({arm,x})=>({arm,x})),arm})
    if(!arm)return original
    const {action,features}=offers.find(t=>t.arm===arm)
    state.arm=arm
    memory.horizon={chapter,seat,arm,round,edits:1,last:round,first:round}
    driver=null
    notify?.({kind:'edit',arm,round,original,action,features})
    return action
  }}
}

// Archived first changes have already been prefix-matched to the control.
// Do not read subsequent changes, terminal data, map IDs or unavailable
// future actions when making a decision at a particular offer.
export function timeline(row){
  const timeline=new Map()
  for(const arm of candidates){
    const offer=row.results[arm].changes[0]
    if(!offer)continue
    const {offset,features,round}=offer
    if(!timeline.has(offset))timeline.set(offset,[])
    const x=describe(arm,features,round,row.players)
    if(!Object.values(x).every(Number.isFinite))throw Error('Invalid offer')
    timeline.get(offset).push({arm,x})
  }
  return [...timeline].sort((a,b)=>a[0]-b[0])
}
export function decide(spec,events){
  let passed=0
  for(const [offset,offers] of events){
    const arm=pickOffer(spec,offers)
    if(arm)return {arm,offset,passed}
    passed++
  }
  return {arm:'keep',offset:null,passed}
}

// Conservative one-step policy improvement. The fixed continuation is
// to accept a later hire when available. Its actual return is a training
// label only. An offer at the SAME time competes directly, never as a
// later alternative. At inference neither later availability nor later
// return is known. Penalize uncertainty across independent terrains.
export function fitOffers(rows,{min=6,risk=.65,charge=.65}={}){
  const tables=Object.fromEntries(candidates.map(a=>[a,[]]))
  for(const row of rows){
    const events=timeline(row)
    let wait=reward(row.original)
    for(const [,offers] of events.reverse()){
      for(const {arm,x} of offers){
        const gain=reward(row.results[arm])-wait
        tables[arm].push({x,gain,id:row.terrain,w:1/row.players})
      }
      if(offers.some(t=>t.arm==='hire'))wait=reward(row.results.hire)
    }
  }
  function leaf(data){
    const maps=Map.groupBy(data,t=>t.id)
    if(maps.size<min)return {value:0,score:0}
    let total=0,mass=0,v=0
    for(const g of maps.values()){
      const net=g.reduce((n,t)=>n+t.gain*t.w,0)
      total+=net
      v+=net*net
      mass+=g.reduce((n,t)=>n+t.w,0)
    }
    const score=Math.max(0,total-risk*Math.sqrt(v+.25))
    return {value:score/(mass+2),score}
  }
  const rules={}
  for(const arm of candidates){
    const tab=tables[arm],root=leaf(tab)
    let best=root.score+charge
    rules[arm]={value:root.value}
    for(const feature of Object.keys(tab[0]?.x??{})){
      const xs=tab.map(t=>t.x[feature]).sort((a,b)=>a-b)
      for(const q of [.25,.5,.75]){
        const threshold=xs[Math.floor((xs.length-1)*q)]
        const a=tab.filter(t=>t.x[feature]<=threshold)
        const b=tab.filter(t=>t.x[feature]>threshold)
        if([a,b].some(g=>new Set(g.map(t=>t.id)).size<min))continue
        const lo=leaf(a),hi=leaf(b)
        if(lo.score+hi.score<=best)continue
        best=lo.score+hi.score
        rules[arm]={feature,threshold,low:lo.value,high:hi.value}
      }
    }
  }
  return {version:1,arms:[...candidates],rules}
}
