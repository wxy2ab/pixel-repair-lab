import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {label,location} from './mistvale-evolution-reactive-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {shared as dispatch} from './mistvale-evolution-reactive-format.mjs'
import {publicVersion} from './mistvale-evolution-reactive-public.mjs'
import {controls} from './mistvale-evolution-reactive-control.mjs'
import {summarize} from './mistvale-evolution-reactive-stats.mjs'

// One policy, frozen before evaluating any transfer match. Stage seven is
// an unseen training batch. No tuning or player promotion on this panel.
const tag='reactive-transfer/',dir=join(location,'transfer')
const file=t=>join(dir,'games',label(t)+'.json.gz')
function frozen(worker=false){
  const panel=controls(worker),base=read(join(location,'control','summary.json'))
  const archive=join(location,'public'),book=read(join(archive,'summary.json'))
  const shared=read(join(archive,'config.json')),policy=read(join(archive,'policy.json'))
  assert.equal(book.key,digest(shared))
  assert.equal(shared.source,publicVersion())
  assert.deepEqual(policy,shared.policy)
  assert.deepEqual(book.games.map(g=>g.id),shared.accepted.map(p=>label(p.task)+'-'+p.stream))
  assert.equal(base.key,panel.key)
  assert.deepEqual(base.games.map(g=>g.id),panel.input.tasks.map(label))
  const config={source:version(['stats','transfer'].map(n=>'mistvale-evolution-reactive-'+n+'.mjs')),
    controls:digest(base),model:digest(book),policy:digest(policy)}
  const key=digest(config)
  function load(t){
    const control=panel.load(t)
    assert.equal(control.hash,base.games[t.i].hash)
    const pick=dispatch(policy)
    const at=control.game.menus.findIndex(m=>pick(m.kind,m.plans)!==m.choice)
    return {...control,at}
  }
  return {input:panel.input,config,key,policy,load}
}
if(workerData?.startsWith?.(tag)){
  const {key,policy,load}=frozen(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,t=>{
    const {at,proof}=load(t)
    assert.ok(at>=0)
    const g=playRules(proof,0,dispatch(policy))
    const {result,hash,trace,combat,terrain}=g
    const data={at,result,hash,trace,combat,terrain,changes:g.menus.filter(m=>m.choice).length}
    assert.ok(!existsSync(file(t)))
    compress(file(t),{data,hash:digest([key,t,data])})
    return label(t)
  })
}
export function scoreTransfer(games){
  // One paired result per map. The positive block number is only a column
  // index for the generic paired-statistics routine. Actual combat stream 0.
  const stats=summarize(games.map(g=>({stage:g.stage,i:g.i,players:g.players,stream:1,
    baseline:g.base,recipe:g.base,learned:g.candidate,changed:g.changed})))
  const reduce=s=>({maps:s.maps,changed:s.changed,base:s.wins.baseline,candidate:s.wins.learned,
    ...s.learnedVsBaseline})
  const count=f=>games.filter(f).length
  return {...reduce(stats),baseTimeouts:count(g=>g.baseTimeout),candidateTimeouts:count(g=>g.candidateTimeout),
    triggered:count(g=>g.at>=0),actions:games.reduce((n,g)=>n+g.work,0),method:stats.method,
    byPlayers:Object.fromEntries(Object.entries(stats.byPlayers).map(([n,s])=>[n,reduce(s)]))}
}
export async function transfer({threads=10,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16)
  const {input,config,key,load}=frozen(false)
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    const missing=[]
    for(const t of input.tasks){
      const {game,at}=load(t)
      if(at>=0&&!existsSync(file(t)))missing.push({t,size:game.trace.length})
      if(at<0)assert.ok(!existsSync(file(t)))
    }
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      const tasks=missing.sort((a,b)=>b.size-a.size).map(m=>m.t)
      await batch(new URL(import.meta.url),tag+key,tasks,null,threads)
    }
    const games=input.tasks.map(t=>{
      const {proof,game,at}=load(t)
      const {seat,config}=proof.row
      const record={stage:t.stage,i:t.i,players:config.sides,seat,at,base:game.win,baseHash:game.hash,
        baseTimeout:game.result.reason==='timeout'}
      // If no menu ever changes, deterministic play has an identical outcome.
      if(at<0)return {...record,candidate:game.win,candidateTimeout:record.baseTimeout,
        changed:false,work:0,candidateHash:game.hash,changes:0}
      const {data,hash}=packed(file(t))
      assert.equal(hash,digest([key,t,data]))
      assert.equal(data.at,at)
      assert.ok(data.changes>0)
      assert.equal(data.combat,game.combat)
      assert.equal(data.terrain,game.terrain)
      assert.equal(traceHash(data.trace),data.hash)
      const offset=game.menus[at].offset
      assert.equal(traceHash(game.trace.slice(0,offset)),traceHash(data.trace.slice(0,offset)))
      return {...record,candidate:data.result.winner===seat,candidateTimeout:data.result.reason==='timeout',
        changed:data.hash!==game.hash,work:data.trace.length,candidateHash:data.hash,changes:data.changes,hash}
    })
    const summary={key,...scoreTransfer(games)}
    write(dir,'summary',{...summary,games},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(await transfer(v))
}
