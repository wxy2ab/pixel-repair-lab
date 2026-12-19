// Play the frozen forecast policy from turn one on every rotation. Only
// after all traces exist, join them to the fixed gate and its two controls.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {load,readPanel} from './mistvale-evolution-routing-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {gate,dir as control,readEvidence} from './mistvale-evolution-rendezvous-gate.mjs'
import {squad,accept,dir as policy} from './mistvale-evolution-rendezvous-squad.mjs'
import {home,match,check,reference} from './mistvale-evolution-rendezvous-play.mjs'
import {trained} from './mistvale-evolution-rendezvous-lane-fit.mjs'
import {frozen} from './mistvale-evolution-rendezvous-learn.mjs'

const revision=reference(import.meta.url,['rendezvous-gate','rendezvous-squad','routing-games',
  'rank-boards','reactive-format','campaign-stats'])
const tag='forecast-direct/'+revision+'/'
export const dir=join(home,'direct',revision)
function setup(index,worker){
  assert.ok(Number.isSafeInteger(index)&&index>=11)
  const input=boards(index,{worker}),source=read(join(control,'model.json'))
  const {model,seal}=trained()
  const plan={revision,index,design:input.hash,tasks:input.tasks,mode:digest(source),
    squad:policy.split(/[\\/]/).at(-1),forecast:seal,arm:'signal'}
  const key=digest(plan),folder=join(dir,'dev-'+index)
  const file=t=>join(folder,'games',t.i+'-'+t.seat+'.json.gz')
  return {input,source,model,plan,key,folder,file}
}
const url=new URL(import.meta.url)
if(workerData?.startsWith?.(tag)){
  const index=Number(workerData.slice(tag.length).split('/')[0])
  const {input,source,model,key,file}=setup(index,true)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag+index+'/'+key,null,t=>{
    const decide=gate(shared(source.shared),t.players)
    const data=match(M,input.load(t),ctx=>squad(M,
      {...ctx,fallback:v=>ctx.fallback(v,decide)},model,'signal'))
    const link=digest([key,t,data])
    assert.ok(!existsSync(file(t)))
    compress(file(t),{data,link})
    return link
  })
}
export function compare(db){
  const {input,plan,key,file}=db
  const {env,book}=readPanel('dev',plan.index),control=readEvidence(plan.index)
  assert.equal(env.input.hash,plan.design)
  assert.equal(digest(control.model),plan.mode)
  assert.equal(control.plan.sources[0].hash,book.hash)
  const rows=input.tasks.map((t,j)=>{
    const r=control.rows[j],proof=input.load(t)
    assert.deepEqual({i:r.i,seat:r.seat,players:r.players},t)
    const trial=packed(file(t)),data=trial.data
    assert.equal(trial.link,digest([key,t,data]))
    const source=load(env,t)
    assert.equal(source.row.link,r.link)
    const base=source.data[r.selected]
    assert.equal(base.hash,r.results.gate.hash)
    assert.equal(base.terrain,proof.row.terrain)
    const result=check({base,proof},data)
    const event=data.events[0]
    if(event){
      assert.ok(accept(event.x))
      assert.deepEqual(base.trace[event.offset][2],event.original)
      assert.ok(data.events.length<=2)
    }
    return {...t,terrain:r.terrain,link:trial.link,control:r.link,round:event?.round??null,
      commands:data.events.length,results:{...r.results,squad:result}}
  })
  const stats=report(rows,['base','shared','gate','squad'])
  const summary={plan:key,hash:digest(rows),interventions:rows.filter(r=>r.round!=null).length,
    commands:rows.reduce((n,r)=>n+r.commands,0),...stats}
  if(plan.index===11){
    const pooled=[...readEvidence(10).rows,...rows]
    assert.equal(new Set(pooled.map(t=>t.terrain)).size,72)
    summary.gate10and11=report(pooled,['base','shared','gate'])
  }
  return {rows,summary}
}
export async function run({index=11,threads=5,verify=false}={}){
  const db=setup(index,false),{input,plan,folder,key,file}=db
  const used=new Set(frozen().plan.terrains)
  assert.equal(input.tasks.length,108)
  for(const t of input.tasks)assert.ok(!used.has(input.load(t).row.terrain))
  const locked=verify||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const pending=input.tasks.filter(t=>!existsSync(file(t)))
    console.log(JSON.stringify({folder,key,pending:pending.length}))
    if(locked)assert.equal(pending.length,0)
    if(pending.length)await batch(url,tag+index+'/'+key,pending,null,threads)
    const {rows,summary}=compare(db)
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  const s=await run({index:Number(v.index??11),threads:Number(v.threads??5),verify:v.verify})
  console.log(JSON.stringify({interventions:s.interventions,commands:s.commands,arms:s.all.arms,
    paired:s.all.pairs.squadVsGate,pooled:s.gate10and11?.all}))
}
