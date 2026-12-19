// Fit executable policies from paired returns and, separately, a search
// order from completed defeats. IDs are used only for balancing and audit.
import assert from 'node:assert/strict'
import {route} from './mistvale-evolution-horizon-policy.mjs'

export const candidates=['line','hire','hold','support','growth','reserve','escort']
const groups=['players','city','fog','own','foes','guards','front','bow','magic','wounded',
  'space/bridgeAccess','space/ridgeAccess','space/passAccess','space/exploredShare',
  'space/ownGround','space/ownCover','space/closeSupport','space/landContact',
  'budget/gold','budget/income','budget/actionsLeft','budget/heroOptions','budget/buildLeft',
  'budget/upgradeOptions','budget/recruitGap','budget/marketGap','budget/potionReady']

export function reward(t){
  return +t.win-.1*t.timeout
}
export function choice(gate,first){
  return first?route(gate.tree,first.x):'keep'
}
export function utility(r,arm){
  return arm==='keep'?0:reward(r.results[arm])-reward(r.original)
}

// Equal total mass per terrain, even when it has four physical seats.
// Optimize the within-seat advantage minus a map-level uncertainty charge.
// A split must improve the combined, penalized objective of its children.
export function trainPolicy(rows,{depth=1,min=6,risk=.6,charge=.75}={}){
  const keep={arm:'keep'}
  const weighted=rows.filter(t=>t.first).map(row=>({
    id:row.id,x:row.first.x,values:candidates.map(arm=>utility(row,arm)/row.players)}))
  function leaf(data){
    let best={tree:keep,value:0}
    const maps=Map.groupBy(data,t=>t.id)
    if(maps.size<min)return best
    for(const [i,arm] of candidates.entries()){
      let sum=0,second=0
      for(const group of maps.values()){
        const gain=group.reduce((s,t)=>s+t.values[i],0)
        sum+=gain
        second+=gain*gain
      }
      const value=sum-risk*Math.sqrt(second+.25)
      if(value>best.value)best={tree:{arm},value}
    }
    return best
  }
  function grow(data,d){
    const stop=leaf(data)
    if(!d||new Set(data.map(t=>t.id)).size<2*min)return stop.tree
    let top=stop.value+charge,best=null
    for(const feature of groups){
      const values=data.map(t=>t.x[feature]).sort((a,b)=>a-b)
      if(!values.every(Number.isFinite)||values[0]===values.at(-1))continue
      const cuts=new Set([.25,.5,.75].map(q=>values[Math.floor(q*(values.length-1))]))
      for(const threshold of cuts){
        const low=[],high=[]
        for(const t of data)(t.x[feature]<=threshold?low:high).push(t)
        if([low,high].some(side=>new Set(side.map(t=>t.id)).size<min))continue
        const value=leaf(low).value+leaf(high).value
        if(value>top){best={feature,threshold,low,high};top=value}
      }
    }
    if(!best)return stop.tree
    const {feature,threshold,low,high}=best
    return {feature,threshold,low:grow(low,d-1),high:grow(high,d-1)}
  }
  return {version:4,tree:grow(weighted,depth)}
}

export function policySet(rows){
  return {
    keep:{version:4,tree:{arm:'keep'}},
    flat:trainPolicy(rows,{depth:0,min:3,risk:.25}),
    stable:trainPolicy(rows,{depth:1,min:8,risk:.8,charge:1}),
    split:trainPolicy(rows,{depth:2,min:5,risk:.4,charge:.45})
  }
}

// This input is collected by replaying only the original trajectory.
// The search may know that the control lost, never a trial's terminal
// result, changed future position, final cost or later edit count.
export function context(row){
  const x=row.first?.x??{}
  return [String(row.players),x.city?'city':'war',x.fog?'fog':'open',
    x.guards?'guard':'exposed',row.original.timeout?'timeout':'eliminated']
}

export function fitRank(samples){
  const evidence=[]
  for(const {row,options} of samples){
    if(row.original.win)continue
    const trials={}
    for(const [arm,{win,actions}] of Object.entries(options)){
      assert.ok(typeof win==='boolean'&&actions>0&&row.original.actions>0)
      trials[arm]={win,cost:Math.min(4,actions/row.original.actions)}
    }
    evidence.push({weight:1/row.players,context:context(row),trials})
  }
  return evidence
}

export const strategies=['joint','local','fast','yield']
export function rank(evidence,query,style='joint'){
  assert.ok(strategies.includes(style))
  const {available,context:features,policy}=query
  const queue=[...new Set(available)]
  assert.equal(queue.length,available.length)
  const plan=[]
  const records=evidence.map(s=>{
    const overlap=s.context.reduce((sum,t,i)=>sum+Number(t===features[i]),0)
    const relevance=style==='local'?(overlap+1)**2/16:1
    return {...s,weight:s.weight*relevance}
  })
  while(queue.length){
    const scores=queue.map(arm=>{
      let n=0,wins=0,effort=0,after=0,additional=0
      for(const {trials,weight} of records){
        const t=trials[arm]
        if(!t)continue
        n+=weight
        wins+=weight*t.win
        effort+=weight*t.cost
        if(plan.length&&plan.every(p=>trials[p.arm]&&!trials[p.arm].win)){
          after+=weight
          additional+=weight*t.win
        }
      }
      const cost=(effort+4)/(n+4)
      const marginal=(wins+1)/(n+6)
      const conditional=style==='yield'?marginal:(additional+6*marginal)/(after+6)
      const boost=style==='joint'&&arm===policy?.025:0
      const exponent=style==='fast'?1:style==='yield'?0:.5
      const score=(conditional+boost)/cost**exponent
      return {arm,score,cost,marginal,conditional}
    })
    scores.sort((a,b)=>b.score-a.score)
    plan.push(scores[0])
    queue.splice(queue.indexOf(scores[0].arm),1)
  }
  return plan
}

// The decision to try a branch is already frozen before consulting cost.
// If a simulation overruns, burn the remaining allowance, with no access
// to that branch's result or the next branch.
export function walk(plan,options,limit){
  let spent=0,completed=0
  for(const {arm} of plan){
    if(spent===limit)break
    const t=options[arm]
    if(t.actions>limit-spent)return {won:false,spent:limit,completed,cut:true}
    spent+=t.actions
    completed++
    if(t.win)return {won:true,spent,completed,cut:false}
  }
  return {won:false,spent,completed,cut:false}
}

// Exact expectation of random order without replacement under the same
// command limit, including the replay prefix. A subset of misses fixes
// the remaining budget, so each subset needs at most one calculation.
export function shuffleChance(options,limit){
  const menu=Object.values(options)
  assert.ok(menu.length<=16)
  const cache=new Map()
  function at(mask,n,left){
    if(!n||!left)return 0
    if(cache.has(mask))return cache.get(mask)
    let p=0
    for(let j=0;j<menu.length;j++){
      if(!(mask&(1<<j)))continue
      const t=menu[j]
      if(t.actions<=left)p+=t.win?1:at(mask^(1<<j),n-1,left-t.actions)
    }
    const chance=p/n
    cache.set(mask,chance)
    return chance
  }
  return at((1<<menu.length)-1,menu.length,limit)
}
