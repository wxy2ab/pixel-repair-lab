// Executable causal policy. The live player sees only the first legal
// offer of each program. No control outcome or trial trajectory enters it.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {opening,proposal} from './mistvale-evolution-horizon-policy.mjs'
import {state} from './mistvale-evolution-decision-state.mjs'

export function vector(fields,x,f){
  // Use bounded, strictly increasing transforms even above the usual
  // operating range. Keep raw distinctions such as one missing crystal.
  const scale={own:12,foes:12,hp:250,foeHp:250,round:12,remaining:18,
    power:300,foePower:300,strongestPower:300,ownGround:7,foeGround:7,
    lordHp:30,lordDamage:30,readyDamage:35,hostileDamage:35,
    ownCover:18,foeCover:18,lordCover:18,groundEdge:12,
    bestNet:16,counterRisk:12,safeDamage:18,allyGain:6,
    stockValue:90,materialIncome:40,marketCost:25,marketGapGold:10,
    marketNextGapGold:10,supplyCost:15,supplyGapGold:10,upgradeNet:20,
    gold:30,income:18,score:.4,powerLead:.4,ridgeLead:.2,passLead:.2,
    bridgeLead:.2,landContact:.2,exploredShare:.5}
  const squash=(v,k)=>v/(Math.abs(v)+k)
  const out=[1]
  for(const k of fields){
    const v=x[k]
    if(!Number.isFinite(v))throw Error('Missing public field '+k)
    out.push(squash(v,scale[k]??1))
  }
  const a=f.after??{},b=f.before??{},c=f.cost??{},old=f.originalCost??{}
  const change=k=>(a[k]??0)-(b[k]??0)
  out.push(...[f.guard,f.ranged,f.canScreen,f.complete,f.danger,
    f.reason==='vacancy',f.reason==='balance',f.reason==='supply',
    f.reason==='secure-upgrade',f.to==='front',f.to==='bow',f.to==='magic'].map(Boolean).map(Number))
  for(const [v,k] of [[f.goldAfter??f.reserve,15],[f.saving,8],[f.payback,5],
    [f.pricePaid,20],[f.shortfall,3],[f.incoming,2],[f.screen,2],[f.heal,3],
    [f.power,24],[f.reach,3],[f.gain,8],[change('block'),8],
    [change('attack'),10],[change('exposure'),12],[change('cooperation'),4],
    [change('shots'),2],[change('cover'),6],[change('focus'),2],
    [typeof c==='number'?c:c.gold,14]])out.push(squash(v??0,k))
  for(const k of ['wood','stone','metal','gem','crystal']){
    const paid=(c[k]??0)-(old[k]??0)
    out.push(squash(paid,2),squash(x[k]-paid,5))
  }
  if(!out.every(Number.isFinite))throw Error('Invalid policy features')
  return out
}
export function score(gate,arm,x,features){
  const v=vector(gate.fields,x,features),w=gate.weights[arm]
  if(!w||w.length!==v.length)throw Error('Decision weight mismatch')
  const value=v.reduce((s,t,j)=>s+t*w[j],0)
  if(!Number.isFinite(value))throw Error('Invalid policy value')
  return value
}
export function choose(gate,x,offers){
  let best=null
  for(const arm of gate.arms){
    const o=offers[arm]
    if(!o)continue
    const value=score(gate,arm,x,o.features)
    if(value>gate.threshold&&(!best||value>best.value))best={arm,value}
  }
  return best
}

export function decisionTurn(M,previous,live,model,gate,notify){
  if(gate.version!==5)throw Error('Invalid decision model')
  const {memory}=model,{chapter,seat,round}=live
  let h=memory.decision
  if(!h||h.chapter!==chapter||h.seat!==seat||h.round>round)
    h=memory.decision={chapter,seat,edits:0,seen:{}}
  h.round=round
  const begin=v=>adaptiveDriver(M,previous,v,model,()=>0)
  let driver=begin(live)
  return {next(v=live){
    if(v.side||v.chapter!==chapter||v.seat!==seat||v.round!==round||v.phase!=='playing')return null
    driver??=begin(v)
    const original=driver.next(v)
    if(!original||h.last===round||h.edits>=3||h.edits&&round-h.first>=5)return original
    if(!['recruit','economy','hireHero','move'].includes(original.kind))return original
    if(!v.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return original
    let pick
    if(h.arm)pick=proposal(M,v,original,h.arm,h.edits)
    else{
      if(!h.open&&!opening(M,v,original))return original
      h.open=true
      const offers={}
      for(const arm of gate.arms){
        if(h.seen[arm])continue
        const o=proposal(M,v,original,arm,0)
        if(!o)continue
        offers[arm]=o
        h.seen[arm]=true
      }
      if(!Object.keys(offers).length)return original
      const choice=choose(gate,state(M,v),offers)
      if(!choice)return original
      h.arm=choice.arm
      h.value=choice.value
      h.first=round
      pick=offers[h.arm]
    }
    if(!pick)return original
    const {action,features}=pick
    h.last=round
    h.edits++
    notify?.({kind:'edit',arm:h.arm,round,original,action,features,value:h.value})
    driver=null
    return action
  }}
}

export function direct(M,{row,pool},gate){
  const {config,seat,rival}=row
  assert.equal(rival,'v1312')
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      return v=>decisionTurn(M,M.v1313Turn,v,model,gate,e=>events.push({offset:trace.length,...e}))
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain,events,trace,result,hash:traceHash(trace)}
  }finally{game.dispose()}
}
