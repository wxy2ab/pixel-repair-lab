// Learn sparse alternatives for tactical menus only. The historical edits
// are proposal evidence, never labels for a complete multi-turn controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {guardedFit} from './mistvale-evolution-transfer.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {ledger} from './mistvale-evolution-bastion-river.mjs'
import {choose} from './mistvale-evolution-bastion-river-queue.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'

const families=['opening','assist']
const fields={
  opening:{lord:[0],kill:[.5],loss:[.1],allies:[0,2],threats:[1,3],risk:[1,3],cover:[35],pressure:[2],
    crowded:[0],reach:[1],parentValue:[-.5,0,.5]},
  assist:{lord:[0],counter:[0],kill:[.5],pressure:[1,3],cover:[35],finish:[.1],taken:[5],
    helpers:[1],targets:[1],sp:[4],extra:[0],gain:[2],parentValue:[-1,0,1]}
}
const name=x=>Object.keys(x).find(k=>k.startsWith('choice_')&&x[k]===1)
const round=n=>Number(n.toFixed(7))
const clamp=n=>Math.min(1,Math.max(n,-1))
function* cuts(kind,a,b){
  yield null
  for(const side of ['a','b']){
    if((side==='a'?a:b)==='choice_direct')continue
    for(const [key,values] of Object.entries(fields[kind]))for(const cut of values)
      for(const low of [true,false])yield {side,key,cut,low}
  }
}
function summarize(rows){
  const groups=Map.groupBy(rows,r=>r.seed)
  let gain=0,loss=0,reward=0
  const folds=new Map()
  for(const g of groups.values()){
    // A map gets a single vote, even if the planner revisited a node.
    const row=g.reduce((a,b)=>b.at<a.at||b.at===a.at&&b.choice<a.choice?b:a)
    const score=.85*row.swing+.15*clamp(row.gain/.6)
    gain+=+(row.swing>0);loss+=+(row.swing<0)
    reward+=score
    folds.set(row.stage,(folds.get(row.stage)??0)+score)
  }
  const values=[...folds.values()],positive=values.filter(t=>t>0).length
  const withoutBest=reward-Math.max(...values)
  // Penalize a large effect carried by just one lucky stage.
  const merit=(reward+withoutBest)/(groups.size+32)
  return {maps:groups.size,gain,loss,positive,stages:values.length,reward:round(reward),
    withoutBest:round(withoutBest),merit:round(merit)}
}
export function learn(data,kind){
  assert.ok(families.includes(kind))
  const rows=data.filter(t=>t.kind===kind&&t.rooted&&t.naturalIndex===0&&name(t.a)&&name(t.b)&&name(t.a)!==name(t.b))
  for(const t of rows){
    assert.ok(Number.isSafeInteger(t.seed)&&t.seed>0&&t.seed<0x80000000)
    assert.ok(Number.isFinite(t.gain)&&[-1,0,1].includes(t.swing))
  }
  const pool=[]
  for(const group of Map.groupBy(rows,t=>name(t.a)+'/'+name(t.b)).values()){
    const a=name(group[0].a),b=name(group[0].b)
    for(const rule of cuts(kind,a,b)){
      const eligible=rule?group.filter(t=>(t[rule.side][rule.key]<=rule.cut)===rule.low):group
      if(eligible.length<14)continue
      const stats=summarize(eligible)
      if(stats.maps<14||stats.stages<4||stats.positive<3||stats.withoutBest<=0||
        stats.gain<2||stats.gain<=stats.loss)continue
      pool.push({a,b,rule,...stats})
    }
  }
  pool.sort((x,y)=>y.merit-x.merit||y.maps-x.maps||Number(!!x.rule)-Number(!!y.rule))
  const edges=[],used=new Set()
  for(const r of pool){
    const pair=[r.a,r.b].sort().join('/')
    if(used.has(pair))continue
    used.add(pair)
    edges.push(r)
    if(edges.length===3)break
  }
  return {kind,rows:rows.length,available:pool.length,edges}
}
export function assemble(champion,stage,proposal){
  const {kind,edges}=proposal
  assert.ok(families.includes(kind)&&edges.length)
  assert.deepEqual(champion.heads,{})
  const trees=edges.map(({a,b,rule,merit})=>{
    assert.ok(a!==b&&merit>0)
    const active=rule?[rule.side+rule.key,rule.cut,rule.low?merit:0,rule.low?0:merit]:merit
    return ['a'+a,0,0,['b'+b,0,0,active]]
  })
  const model={...champion,stage,heads:{[kind]:{trees,margin:0}}}
  signature(model)
  return model
}
export function refill({prior,submitted,data}){
  const original=choose({prior,proposals:[submitted]})
  if(original.weights)return {reason:'already-fresh',original,models:[original.weights],learned:[],queue:[]}
  const learned=families.map(kind=>learn(data,kind))
  const generated=learned.filter(t=>t.edges.length).map(t=>assemble(prior.champion,submitted.stage,t))
  const models=[],queue=[]
  let proposals=[submitted,...generated]
  while(true){
    const decision=choose({prior,proposals})
    queue.push(decision)
    if(!decision.weights)break
    assert.ok(!models.some(m=>signature(m)===signature(decision.weights)))
    models.push(decision.weights)
    // Exclude this exact weight for the rest of the batch only. It has
    // been queued, not yet evaluated. No fabricated outcome or receipt.
    proposals=proposals.filter(m=>signature(m)!==signature(decision.weights))
  }
  return {reason:models.length?'training-refill':'no-supported-replacement',original,models,learned,queue}
}
const path=(n,f)=>join(stagePath(river,n),f)
export function train(stage=31){
  assert.ok(Number.isSafeInteger(stage)&&stage>=11&&stage<5998)
  const prior=ledger(stage-1),batches=[],samples=[],links=[],seeds=new Set()
  assert.deepEqual(prior.champion,{schema:1,stage:0,heads:{}})
  for(let k=stage-5;k<=stage;k++){
    const commit=read(path(k,'summary.json'))
    assert.equal(commit.stage,k)
    assert.equal(commit.source,prior.source)
    assert.equal(commit.hashes.prev,digest(read(path(k-1,'summary.json'))))
    assert.equal(read(path(k-1,'summary.json')).champion,prior.champion.stage)
    const data=packed(path(k,'examples.json.gz'))
    assert.equal(digest(data),commit.hashes.data)
    const keys=new Set(data.player.map(t=>t.seed))
    for(const seed of keys){
      assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000&&!seeds.has(seed))
      seeds.add(seed)
    }
    batches.push(data.player)
    samples.push(...data.player.map(t=>({...t,stage:k})))
    links.push({stage:k,hash:commit.hashes.data,count:data.player.length})
  }
  const sealed=read(path(stage,'summary.json'))
  assert.equal(sealed.hashes.prev,prior.tip)
  const submitted=read(path(stage,'model.json'))
  assert.equal(sealed.hashes.model,digest(submitted))
  const fitted=guardedFit(stage,batches,prior.champion,sealed.diagnosis.profile)
  assert.deepEqual(fitted.model,submitted,'Requires an unpatched historical fit')
  const result=refill({prior,submitted,data:samples})
  assert.equal(result.reason,'training-refill','This entry requires an actual stalled fit with supported replacements')
  return {stage,links,commit:digest(sealed),tip:prior.tip,source:prior.source,champion:prior.champion,
    profile:sealed.diagnosis.profile,playerMaps:seeds.size,trainingSeeds:[...seeds],submitted,...result}
}
