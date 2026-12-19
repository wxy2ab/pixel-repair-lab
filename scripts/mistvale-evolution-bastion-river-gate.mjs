// Before allocating an evaluation, compare deployed controllers, not stage
// numbers, in the same simulator and against the same champion. A repeat
// kept for measurement must be explicitly tagged, never silently relabelled.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {signature,structure} from './mistvale-evolution-river-distinct.mjs'

const strategyKey=m=>{
  const p=structure(m)
  return p.heads.strategy?digest([p.heads.strategy,p.strategyLimit,p.strategyTurns]):null
}
export function record({source,champion,candidate}){
  assert.match(source,/^[0-9a-f]{64}$/)
  assert.ok(champion.stage<candidate.stage,'Expected a historical champion')
  return {stage:candidate.stage,source,incumbent:signature(champion),key:signature(candidate),
    strategy:strategyKey(candidate)}
}
export function route({source,champion,candidate,history,alternatives=[],replicate=false}){
  const current=record({source,champion,candidate})
  assert.equal(typeof replicate,'boolean')
  const seen=new Map(),strata=[]
  let previous=0
  for(const row of history){
    assert.ok(Number.isSafeInteger(row.stage)&&row.stage>previous&&row.stage<current.stage,
      'History must be strictly earlier and ordered')
    previous=row.stage
    if(row.source!==source||row.incumbent!==current.incumbent)continue
    if(!seen.has(row.key))seen.set(row.key,[])
    seen.get(row.key).push(row.stage)
    if(current.strategy&&current.strategy===row.strategy)strata.push(row.stage)
  }
  const duplicates=seen.get(current.key)??[]
  const reasons={...current,duplicates,sameStrategy:strata}
  if(current.incumbent===current.key)return {...reasons,action:'refit',weights:null}
  if(!duplicates.length)return {...reasons,action:'new',weights:candidate}
  if(replicate)return {...reasons,action:'explicit-replication',weights:candidate}
  // The caller supplies challengers in training-only, pre-ranked order.
  // Never reuse a previous result as an outcome on an unobserved map.
  for(const alt of alternatives){
    assert.equal(alt.stage,current.stage)
    const key=signature(alt)
    if(key!==current.incumbent&&!seen.has(key))return {...reasons,action:'training-screen',
      replacement:key,weights:alt}
  }
  return {...reasons,action:'seek-alternative',weights:null}
}

// At every strategy decision these five values are fixed by the map rules.
// A fixed cut cannot defer the first intervention to another turn. Dynamic
// quantities such as troop count, cash, hall ownership or risk are excluded.
const cuts={sides:[2,3],fog:[0],city:[0],eliminate:[0],one:[0]}
export const rules=Object.freeze(Object.entries(cuts).flatMap(([feature,values])=>
  values.flatMap(cut=>[true,false].map(low=>Object.freeze({feature,cut,low})))))
// Back off to at most two public conditions only when single cuts have no
// eligible challenger. Keep all the comparisons, including aliases.
const pairs=rules.flatMap((a,i)=>rules.slice(i+1).filter(b=>a.feature!==b.feature||
  a.cut<b.cut&&!a.low&&b.low).map(b=>[a,b]))
export function allows(rule,frame){
  if(Array.isArray(rule)){
    assert.ok(rule.length===2&&rule.every(t=>!Array.isArray(t)),'Expected two constant cuts')
    const [a,b]=rule.map(t=>allows(t,frame))
    return a&&b
  }
  const {feature,cut,low}=rule
  assert.ok(Object.hasOwn(cuts,feature)&&cuts[feature].includes(cut)&&typeof low==='boolean','Invalid constant split')
  const x=frame[feature]
  assert.ok((feature==='sides'?[2,3,4]:[0,1]).includes(x),'Missing rule value')
  return (x<=cut)===low
}
export function restrict(champion,candidate,rule){
  // This exact reuse argument requires a neutral baseline and no other
  // interventions. Keep an explicit margin check: at a negative margin a
  // forest returning zero would still change its vote.
  const p=structure(candidate),head=p.heads.strategy
  assert.deepEqual(structure(champion),{heads:{}},'Expected the unmodified baseline')
  assert.ok(head&&head.margin>=0,'Need a nonnegative strategy margin')
  assert.deepEqual(p,{heads:{strategy:head},strategyLimit:1},'Only a single pure strategy edit is supported')
  allows(rule,{sides:2,fog:0,city:0,eliminate:0,one:0})
  const trees=head.trees.map(tree=>[rule].flat().reduceRight((t,{feature,cut,low})=>
    ['a'+feature,cut,low?t:0,low?0:t],tree))
  const result={...candidate,heads:{strategy:{...head,trees}}}
  signature(result)
  return result
}
export function distinctMaps(rows){
  assert.ok(rows.length)
  const seeds=new Set(),terrain=new Set()
  for(const r of rows){
    assert.ok(Number.isSafeInteger(r.seed)&&r.seed>0&&r.seed<0x80000000,'Training maps only')
    assert.ok(r.terrain&&!seeds.has(r.seed)&&!terrain.has(r.terrain),'Repeated training board')
    seeds.add(r.seed);terrain.add(r.terrain)
  }
}
export function assess(rows,rule=null){
  distinctMaps(rows)
  let base=0,wins=0,gain=0,loss=0,changed=0,skippedChanges=0,extraTimeouts=0,selected=0
  const assignment=[]
  for(const {frame,control,trial} of rows){
    for(const item of [control,trial]){
      assert.equal(typeof item.win,'boolean')
      assert.equal(typeof item.timeout,'boolean')
      assert.ok(item.hash)
    }
    const use=!rule||allows(rule,frame),pick=use?trial:control
    if(trial.hash===control.hash)assert.deepEqual(trial,control,'Same commands but inconsistent outcomes')
    if(use)selected++
    if(pick.hash!==control.hash)changed++
    if(pick.hash!==trial.hash)skippedChanges++
    wins+=+pick.win;base+=+control.win
    gain+=+(pick.win&&!control.win);loss+=+(!pick.win&&control.win)
    extraTimeouts+=+pick.timeout-+control.timeout
    assignment.push(pick.hash)
  }
  return {maps:rows.length,selected,changed,skippedChanges,base,wins,gain,loss,net:gain-loss,
    extraTimeouts,behavior:digest(assignment)}
}
// Return an ordered training shortlist, not a promotion. Collapse identical
// traces within this sample and retain the first matching rule. A new
// signature alone does not establish new behavior.
export function shortlist(rows){
  const full=assess(rows),seen=new Set()
  const screen=(rule,index)=>{
    const m=assess(rows,rule)
    const disposition=m.changed<4||m.skippedChanges<4?'insufficient-divergence':
      seen.has(m.behavior)?'same-traces':m.extraTimeouts>0?'extra-timeouts':
      m.gain<2||m.net<=Math.max(full.net,0)?'insufficient-gain':'try'
    seen.add(m.behavior)
    return {index,rule,...m,disposition}
  }
  const audit=rules.map(screen)
  if(!audit.some(r=>r.disposition==='try'))
    for(const rule of pairs)audit.push(screen(rule,audit.length))
  const ranked=audit.filter(r=>r.disposition==='try').sort((a,b)=>
    b.net-a.net||a.loss-b.loss||a.extraTimeouts-b.extraTimeouts||b.changed-a.changed||a.index-b.index)
  return {full,audit,ranked}
}
