// A complete independent rotation. Gameplay has no access to the control
// log. The comparison phase opens both sets of traces after all seats finish.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {readPanel,load,home as panels} from './mistvale-evolution-routing-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {duelTurn,chooseDuel} from './mistvale-evolution-duel-policy.mjs'
import {frozen,dir as fit} from './mistvale-evolution-duel-fit.mjs'
import {book} from './mistvale-evolution-duel-book.mjs'

const revision=version([import.meta.url,...['duel-fit','duel-policy','duel-offer','duel-menu',
  'role-effects','role-moves','role-matrix','campaign-stats','routing-games','rank-boards',
  'known-forts','adaptive-driver','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='duel-eval/'+revision
export function direct(M,{row,pool},gate){
  const {config,seat,rival}=row
  assert.equal(rival,'v1312')
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      return v=>duelTurn(M,M.v1313Turn,v,model,gate,e=>events.push({offset:trace.length,...e}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,hash:traceHash(trace),events,result}
  }finally{g.dispose()}
}
export function check(data,base,seat,gate){
  assert.equal(data.terrain,base.terrain)
  assert.equal(data.combat,base.combat)
  assert.equal(traceHash(base.trace),base.hash)
  assert.ok(data.events.length<=1)
  const t=data.events[0],arm=t?.choice.arm??'keep'
  if(t){
    const {event,offset,choice,round,issued}=t
    assert.deepEqual(chooseDuel(gate,event),choice)
    assert.deepEqual(base.trace[offset],[seat,round,event.original])
    assert.equal(traceHash(base.trace.slice(0,offset)),traceHash(data.trace.slice(0,offset)))
    assert.deepEqual(issued,arm==='matrix'?event.action:event.original)
    assert.deepEqual(data.trace[offset],[seat,round,issued])
    assert.notDeepEqual(event.action,event.original)
  }
  if(arm==='keep'){
    assert.equal(data.hash,base.hash)
    assert.deepEqual(data.result,base.result)
  }
  return {arm,round:t?.round??null,offset:t?.offset??null,choice:t?.choice??null,
    original:t?.event.original??null,issued:t?.issued??null,alternative:t?.event.action??null,
    gap:t?.event.gap??null}
}
function setup(index,worker=false){
  assert.ok(Number.isSafeInteger(index)&&index>=9&&index<16384)
  const {model,summary}=frozen(),input=boards(index,{worker})
  const dir=join(fit,'development',revision,'dev-'+index)
  const plan={revision,index,checkpoint:digest(summary),model:summary.model,design:input.hash,
    tasks:input.tasks,primary:'duelVsBase',secondary:'duelVsShared',rival:'v1312',stream:0}
  const file=t=>join(dir,'games',t.i+'-'+t.seat+'.json.gz')
  if(!worker){
    const exclude=new Set(summary.terrains)
    for(const group of ['test','hard'])for(const t of book(group).rows)exclude.add(t.terrain)
    const unique=new Set()
    for(const t of input.tasks){
      const {row}=input.load(t)
      assert.ok(row.split==='dev'&&row.config.seed>=0x80000000&&row.config.seed<0xc0000000)
      assert.ok(!exclude.has(row.terrain))
      unique.add(row.terrain)
    }
    assert.deepEqual([unique.size,input.tasks.length],[36,108])
  }
  return {model,input,dir,plan,key:digest(plan),file}
}
if(workerData?.startsWith?.(tag+'/')){
  const [,,index,key,replay]=workerData.split('/')
  const env=setup(+index,true),M=runtime()
  assert.equal(key,env.key)
  installKnownForts(M)
  if(replay==='play')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,t=>{
    const data=direct(M,env.input.load(t),env.model.gate)
    terminal(data,t.seat)
    const link=digest([key,t,data]),path=env.file(t)
    if(replay==='repeat')assert.equal(link,packed(path).link)
    else{assert.ok(!existsSync(path));compress(path,{link,data})}
    return link
  })
}
export function compare(index){
  const {model,input,dir,plan,key,file}=setup(index)
  const {env,book:archive}=readPanel('dev',index)
  assert.equal(env.input.hash,plan.design)
  assert.deepEqual(env.config.policy,model.shared)
  assert.deepEqual(env.input.tasks,plan.tasks)
  const rows=input.tasks.map((t,j)=>{
    const {row,data:{base,shared}}=load(env,t)
    assert.deepEqual(row,archive.rows[j])
    const {data,link}=packed(file(t))
    assert.equal(link,digest([key,t,data]))
    const results={base:terminal(base,t.seat),shared:terminal(shared??base,t.seat),duel:terminal(data,t.seat)}
    const details=check(data,base,t.seat,model.gate)
    return {...t,terrain:row.terrain,control:row.link,link,...details,results}
  })
  const stats=report(rows,['base','shared','duel'])
  const summary={key,archive:archive.hash,rows:digest(rows),model:plan.model,stats}
  return {dir,rows,summary}
}
export async function evaluate({index=9,threads=5,verify=false,repeat=false,follow=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=12)
  const {dir,plan,key,file}=setup(index),release=verify||repeat?()=>{}:lock(dir)
  try{
    const locked=verify||repeat||existsSync(join(dir,'summary.json'))
    write(dir,'plan',plan,locked)
    const missing=plan.tasks.filter(t=>!existsSync(file(t)))
    assert.ok(!locked||!missing.length)
    const jobs=(repeat?plan.tasks:missing).toSorted((a,b)=>b.players-a.players)
    console.log(JSON.stringify({dir,jobs:jobs.length,model:plan.model}))
    if(jobs.length)await batch(new URL(import.meta.url),[tag,index,key,repeat?'repeat':'play'].join('/'),jobs,null,threads)
    const path=join(panels,'dev','batch-'+index,'outcomes.json')
    if(!existsSync(path)&&!follow){
      assert.ok(!locked)
      console.log('Direct games saved. Control rotation still in progress.')
      return
    }
    while(!existsSync(path))await delay(10000)
    const {rows,summary}=compare(index)
    write(dir,'results',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(summary.stats))
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'},follow:{type:'boolean'}}})
  for(const k of ['index','threads'])if(v[k])v[k]=Number(v[k])
  await evaluate(v)
}
