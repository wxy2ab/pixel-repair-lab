// Learn which second attempt adds a solution after the FIRST attempt fails.
// All three second options are executed on the same board. The first-stage
// proposer is frozen so changes in the data do not redefine these labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home,id} from './mistvale-evolution-harbor-games.mjs'
import {design} from './mistvale-evolution-harbor-river-games.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([import.meta.url,'mistvale-evolution-harbor-second.mjs',
  'mistvale-evolution-harbor-rerank.mjs','mistvale-evolution-campaign-stats.mjs'])
const source='0488d2a51f88e351a59a81335f8d0bff4bfdcd5b4b89a793ed1bfb58198c1126'
const worker=new URL('./mistvale-evolution-harbor-second.mjs',import.meta.url)
export function situation(t){
  const {index,players,fog,first,second}=t
  return {index,players,fog,won:t.results.base.win,arm:first.arm,family:first.family,
    signal:first.signal,alternatives:[...second.within,second.switch]}
}
export function training(rows){
  return rows.filter(t=>!t.hit).map(t=>{
    const x=situation(t)
    return {x,y:x.alternatives.map(k=>Number(improved(t.results.base,t.results[k])))}
  })
}
// Only paired differences matter. A double win or double loss cannot
// create an advantage. Thin or tied evidence falls back to the first
// untried implementation of the same strategy.
export function choose(memory,x){
  const delta=[0,0,0],support=[0,0,0]
  for(const {x:p,y} of memory){
    assert.ok(p.index<x.index,'Cannot see current or later results')
    if(p.family!==x.family)continue
    const scale=(p.arm===x.arm?1:.45)*(p.won===x.won?1:.45)*
      (p.signal===x.signal?1:.55)*(p.players===x.players?1:.65)*(p.fog===x.fog?1:.85)
    for(let i=1;i<3;i++){
      const w=scale*(p.alternatives[i]===x.alternatives[i]?1:.65)
      delta[i]+=w*(y[i]-y[0])
      support[i]+=w*Math.abs(y[i]-y[0])
    }
  }
  const score=delta.map((v,j)=>j?(v-.5)/(support[j]+3):0)
  const slot=score.indexOf(Math.max(...score))
  return {slot,arm:x.alternatives[slot],delta,support}
}
export function decide(t,prior){
  const good=k=>improved(t.results.base,t.results[k])
  const {arm}=t.first,hit=good(arm)
  assert.equal(hit,t.hit)
  const x=situation(t)
  const pick=hit?null:choose(prior,x)
  const options={stay:x.alternatives[0],switch:x.alternatives[2],learned:t.second.chosen,paired:pick?.arm}
  const results={}
  for(const [mode,k] of Object.entries(options)){
    const path=hit?[arm]:[arm,k]
    const win=good(path.at(-1))
    results[mode]={win,timeout:false,hash:digest(path),path,actions:path.reduce((s,a)=>s+t.results[a].actions,0)}
    if(mode!=='paired')assert.deepEqual([win,path],[t.paths[mode].success,t.paths[mode].order])
  }
  return {i:t.i,seat:t.seat,players:t.players,index:t.index,x,pick,results,hit}
}
export function metrics(rows){
  const keys=['stay','switch','learned','paired']
  const scores=report(rows,keys)
  const totals=Object.fromEntries(keys.map(k=>[k,{
    improved:rows.filter(t=>t.results[k].win).length,
    rescued:rows.filter(t=>!t.x.won&&t.results[k].win).length,
    attempts:rows.reduce((s,t)=>s+t.results[k].path.length,0),
    actions:rows.reduce((s,t)=>s+t.results[k].actions,0)}]))
  return {scores,totals,first:rows.filter(t=>t.hit).length,losses:rows.filter(t=>!t.x.won).length,
    slots:[0,1,2].map(j=>rows.filter(t=>t.pick?.slot===j).length)}
}

export async function run(last=63,verify=false){
  assert.ok(Number.isSafeInteger(last)&&last>=58&&last<=512)
  const base=join(home,'second',source),parent=get(base,'plan'),s=get(base,'summary')
  const history=get(base,'history'),weights=get(base,'weights'),start=get(base,'rows')
  assert.deepEqual([digest(parent),digest(history),digest(weights),digest(start)],
    [source,parent.training,parent.weights,s.hash])
  const plan={revision,source,prior:s.hash,domain:parent.domain,training:parent.training,
    weights:parent.weights,producer:parent.revision,split:'search',first:58}
  const key=digest(plan),dir=join(home,'rolling',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const memory=training(start),all=[]
    const used=new Set(parent.maps.map(t=>t.terrain))
    const original=get(join(home,'family',parent.key),'plan')
    for(const t of get(join(home,'league',original.source),'plan').maps)used.add(t.terrain)
    assert.equal(used.size,90)
    console.log(JSON.stringify({key,last}))
    for(let index=58;index<=last;index++){
      const db=design(index),path=join(dir,'batch-'+index)
      const maps=db.plan.maps.filter(t=>!t.config.townLimits?.actions).map(t=>({...t,index}))
      assert.equal(db.plan.domain,parent.domain)
      assert.equal(maps.length,6)
      for(const m of maps){assert.ok(!used.has(m.terrain));used.add(m.terrain)}
      const generation={...plan,key,index,maps,boards:db.key,policy:digest(memory)}
      const closed=verify||existsSync(join(path,'summary.json'))
      for(const [k,v] of Object.entries({plan:generation,policy:memory,history,weights}))write(path,k,v,closed)
      let rows
      if(!verify&&closed)rows=get(path,'rows')
      else rows=(await batch(worker,'harbor-second/'+plan.producer,
        maps.map(map=>({map,key:digest(generation),dir:path,verify:closed})),null,Number(process.env.HARBOR_WORKERS||3))).flat()
      assert.deepEqual(rows.map(id),maps.flatMap(m=>m.config.races.map((_,seat)=>id({i:m.i,seat}))))
      assert.ok(rows.every(t=>t.index===index))
      const decisions=rows.map(t=>decide(t,memory))
      all.push(...decisions)
      const summary={key,index,hash:digest(rows),decisions:digest(decisions),policy:generation.policy,
        repairs:rows.reduce((s,t)=>s+Object.values(t.repairs).reduce((v,c)=>v+c,0),0),
        ...metrics(all)}
      for(const [k,v] of Object.entries({rows,decisions,summary}))write(path,k,v,closed)
      // Only add completed, fully checked batches after scoring them.
      memory.push(...training(rows))
      console.log(JSON.stringify({index,first:summary.first,slots:summary.slots,totals:summary.totals}))
    }
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??63),process.argv.includes('--verify'))
