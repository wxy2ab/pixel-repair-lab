// Counterfactual runs are always paid for in full, including retries.
// Keep candidate fitting, training selection and game promotion separate.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {spawnSync} from 'node:child_process'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,files} from './mistvale-evolution-beacon-data.mjs'
import {frozen,view,batch} from './mistvale-evolution-beacon-cycle.mjs'
import {sequence} from './mistvale-evolution-compass-muster-series.mjs'
import {compare,train,select,better,arms} from './mistvale-evolution-beacon-search.mjs'
import {measure,policies,fit} from './mistvale-evolution-beacon-learn.mjs'
import {setup,validate,audit,opponent} from './mistvale-evolution-beacon-harvest.mjs'

const revision=version([import.meta.url,...[...files,'beacon-cycle','beacon-policy','beacon-search','beacon-learn',
  'beacon-harvest','beacon-orders','beacon-data'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const location=join(home,'adapt',revision)
export function verifyResult(t){
  for(const name of ['actions','rounds','losses'])
    assert.ok(Number.isSafeInteger(t[name])&&t[name]>=(name==='losses'?0:1),'Invalid '+name)
  assert.ok(typeof t.win==='boolean'&&typeof t.timeout==='boolean'&&!(t.win&&t.timeout),'Contradictory outcome')
  assert.match(t.hash,/^[a-f0-9]{64}$/)
}
export function validateBlock(rows,index,maps){
  assert.equal(rows.length,108)
  const ids=new Set(),seen=new Map(),disjoint=new Set(maps)
  for(const {request,policy:p,results,key} of rows){
    assert.equal(p.index,index)
    assert.equal(key,p.terrain)
    assert.ok(!disjoint.has(key))
    const id=p.i+'/'+p.seat
    assert.ok(!ids.has(id))
    ids.add(id)
    if(!seen.has(key))seen.set(key,{i:p.i,n:p.players,seats:new Set()})
    const group=seen.get(key)
    assert.equal(group.i,p.i)
    assert.equal(group.n,p.players)
    assert.ok(p.seat>=0&&p.seat<p.players&&!group.seats.has(p.seat))
    group.seats.add(p.seat)
    verifyResult(p.base)
    assert.deepEqual(p.alternative,results.muster)
    if(request){
      assert.equal(request.id,id)
      for(const field of Object.keys(request.base))assert.equal(request.base[field],p.base[field])
    }
    for(const k of arms){
      verifyResult(results[k])
      if(!request?.options.includes(k))assert.deepEqual(results[k],p.base)
    }
  }
  assert.ok([...seen.values()].every(t=>t.seats.size===t.n))
  for(const n of [2,3,4])assert.equal([...seen.values()].filter(t=>t.n===n).length,12)
  return [...seen.keys()]
}
export function tally(runs){
  for(const t of runs){
    let cost=0
    for(const attempt of t.log){
      cost+=attempt.actions
      assert.equal(cost,attempt.used)
      assert.ok(cost<=t.budget)
      if(attempt.finished)verifyResult(attempt.result)
      else assert.equal(cost,t.budget)
    }
    assert.equal(cost,t.used)
    assert.equal(new Set(t.winners.map(t=>t.id)).size,t.improved)
    for(const w of t.winners)assert.ok(better(w.base,w.result))
  }
  return runs.map(({log,winners,...row})=>row)
}
export function overview(history){
  return [false,true].map(refine=>{
    const totals=Object.create(null)
    for(const {scores} of history)for(const t of scores)if(t.refine===refine&&t.budget===25000){
      const r=totals[t.mode]??={n:0,improved:0,used:0,saved:0,lossesSaved:0,completed:0,retries:0}
      r.n++
      for(const k of ['improved','used','saved','lossesSaved','completed','retries'])r[k]+=t[k]
    }
    return {refine,totals}
  })
}
// Gate on preceding batches only. Keep the trained challenger for a
// paired comparison even when it loses to a much simpler rule.
export function choice(recent){
  const score=name=>recent.slice(-3).map(h=>h.forward[name]).filter(Boolean)
    .reduce((s,t)=>s+t.gained-t.lost,0)
  const values={keep:0,groups:score('groups'),all:score('all'),learned:score('prior')}
  const name=Object.keys(values).sort((a,b)=>values[b]-values[a])[0]
  return {name,values}
}
export function warm(){
  const history=[],maps=[],past=[]
  for(const [j,index] of sequence.entries()){
    const n=j+1,t=frozen(n),block=batch(index)
    const rows=block.rows.map((r,k)=>({...r,policy:block.policy[k]}))
    assert.equal(t.plan.sources[j],block.hash)
    maps.push(...validateBlock(rows,index,maps))
    assert.deepEqual(maps,t.maps)
    past.push(...rows)
    const dir=join(home,'cycle',t.plan.revision,String(n))
    const runs=read(join(dir,'runs.json'))
    assert.equal(t.summary.runs,digest(runs))
    assert.deepEqual(tally(runs),t.summary.scores)
    history.push(t.summary)
  }
  const train=frozen(6)
  const plan={revision,warm:train.key,history:digest(history),maps,opponent,
    size:past.length,old:overview(history.slice(1)),future:overview(history.slice(3))}
  return {maps,past,history,plan,prior:train}
}
function runPhase(index,threads,repeat,fast){
  const file=fileURLToPath(new URL('./mistvale-evolution-beacon-harvest.mjs',import.meta.url))
  const options=[file,'--index',String(index),'--threads',String(threads)]
  if(fast)options.unshift('--import','./scripts/mistvale-v13-fast.mjs')
  if(repeat)options.push('--repeat')
  const r=spawnSync(process.execPath,options,{stdio:'inherit',windowsHide:true,cwd:root})
  if(r.error)throw r.error
  return r.status===0
}
function active(dir){
  try{
    const pid=Number(readFileSync(join(dir,'trainer.pid'),'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){
    if(['ENOENT','ESRCH'].includes(e.code))return false
    throw e
  }
}
async function block(db,index,threads,collect){
  const {dir}=db,until=Date.now()+86400000
  if(collect){
    while(active(dir)){
      assert.ok(Date.now()<until,'Waiting for an active collector')
      await delay(30000)
    }
    if(!existsSync(join(dir,'summary.json'))&&!runPhase(index,threads,false,true)){
      // Recover partial work without acceleration. Never replace a sealed
      // result. A controller error in both modes stops this branch.
      assert.ok(runPhase(index,1,false,false),'Native recovery failed')
    }
    if(!existsSync(join(dir,'verified.json')))assert.ok(runPhase(index,threads,true,false),'Native confirmation failed')
  }
  const rows=validate(db)
  const summary=read(join(dir,'summary.json'))
  assert.deepEqual(read(join(dir,'verified.json')),{hash:digest(summary),links:audit(rows)})
  return {rows,summary}
}
export async function adapt({through=16,threads=2,verify=false,collect=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=13&&through<=24)
  assert.ok([1,2,3].includes(threads)&&!(verify&&collect))
  const release=verify?()=>{}:lock(location)
  try{
    const {maps,past,history,plan,prior:initial}=warm()
    write(location,'start',plan,verify)
    const fresh=[]
    let prior=initial
    console.log(JSON.stringify({location,start:initial.key,rows:past.length,through}))
    for(let index=14;index<=through;index++){
      const db=setup(index),dir=join(location,String(index))
      const sealed=verify||existsSync(join(dir,'seal.json'))
      const decision=choice(history)
      const spec={revision,index,opponent,source:db.key,prior:prior.key,decision,orders:prior.chosen,maps:[...maps]}
      write(dir,'plan',spec,sealed)
      const {rows,summary:source}=await block(db,index,threads,collect)
      maps.push(...validateBlock(rows,index,maps))
      // Current labels are only used after the frozen decision and
      // alternative search schedules have been evaluated on this block.
      const runs=await compare(rows,view(prior))
      const scores=tally(runs),choices=policies([])
      const rules={keep:choices.keep,all:choices.all,groups:prior.summary.groups,prior:prior.model.rule}
      const forward=Object.fromEntries(Object.entries(rules).map(([k,r])=>[k,measure(rows.map(t=>t.policy),r)]))
      forward.selected=forward[decision.name==='learned'?'prior':decision.name]
      fresh.push(...rows)
      history.push({scores,forward})
      // Old opponent traces are a warm start. Once two entire new blocks
      // exist, train a separate response to the new opponent.
      const sameOpponent=fresh.length>=216
      const training=sameOpponent?fresh:[...past,...fresh]
      const stage=fit(training.map(t=>t.policy)),planner=train(training)
      const model={intent:initial.model.intent,rule:stage.rule}
      const chosen={rescue:select(history,false),refine:select(history,true)}
      const summary={plan:digest(spec),source,training:training.length,sameOpponent,
        name:stage.name,cross:stage.cross,groups:stage.groups,chosen,forward,scores,
        rolling:overview(history.slice(-3)),next:choice(history),model:digest(model),planner:digest(planner),runs:digest(runs)}
      const key=digest(summary)
      for(const [name,value] of Object.entries({model,planner,runs,summary,seal:{key}}))write(dir,name,value,sealed)
      prior={key,model,planner,chosen,summary}
      console.log(JSON.stringify({key,index,chosen,next:summary.next,name:stage.name,forward}))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},collect:{type:'boolean'}}})
  await adapt({...v,threads:Number(v.threads??2),through:Number(v.through??16)})
}
