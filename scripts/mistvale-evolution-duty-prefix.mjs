// Training-only ablations. The sole intervention is the number of duty
// orders permitted. The reference trace is never passed to the player.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {basename,join} from 'node:path'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {dir as duties} from './mistvale-evolution-duty-games.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'

const revision=digest([basename(trials.dir),version([import.meta.url,
  'mistvale-evolution-rendezvous-play.mjs','mistvale-evolution-rank-cache.mjs'])])
export const dir=join(duties,'prefixes',revision)
const url=new URL(import.meta.url),tag='duty-prefix/'+revision+'/'

// Include every feasible count, merging the named contrasts at the same
// cutoff. A missing first shot is not a separate full-length treatment.
export function cuts(events){
  assert.ok(Array.isArray(events)&&events.length)
  const list=Array.from({length:events.length+1},(_,k)=>({k,labels:[]}))
  list[0].labels.push('control')
  list[1].labels.push('one')
  if(list[2])list[2].labels.push('two')
  let prev=-1,round=0
  for(const [i,e] of events.entries()){
    assert.ok(Number.isSafeInteger(e.offset)&&e.offset>prev&&Number.isSafeInteger(e.round)&&e.round>=round)
    if(e.stage==='fire'||e.stage==='counterpress'){
      if(!list.some(t=>t.labels.includes('firstAttack')))list[i+1].labels.push('firstAttack')
      if(e.stage==='fire'&&!list.some(t=>t.labels.includes('fire')))list[i+1].labels.push('fire')
    }
    prev=e.offset
    round=e.round
  }
  list[events.filter(e=>e.round===events[0].round).length].labels.push('firstTurn')
  list.at(-1).labels.push('full')
  return list
}

// The budget counts notify calls, not ordinary moves or turns. In the
// middle of a pair the original controller starts on the *updated* board.
export function limited(M,ctx,model,k,start=firstDuty){
  assert.ok(Number.isSafeInteger(k)&&k>=0)
  const fallback=v=>ctx.fallback(v,()=>0)
  if(!k)return fallback
  let left=k
  const active=start(M,{...ctx,fallback,notify:event=>{
    assert.ok(left>0)
    left--
    ctx.notify(event)
  }},model,'first')
  return live=>{
    if(!left)return fallback(live)
    const driver=active(live)
    let rest
    return {next(v=live){
      if(left)return driver.next(v)
      rest??=fallback(v)
      return rest.next(v)
    }}
  }
}

export function inspect(record,original,data,k){
  assert.ok(Number.isSafeInteger(k)&&k>=0&&k<=original.events.length)
  const result=check(record,data)
  assert.deepEqual(data.events,original.events.slice(0,k),'Duty events changed')
  // Until the next omitted duty order all intervening opponents and
  // fallback orders must still agree, even across multiple rounds.
  const required=original.events[k]?.offset??original.trace.length
  assert.deepEqual(data.trace.slice(0,required),original.trace.slice(0,required),'Prefix diverged')
  if(!k)assert.deepEqual(data.trace,record.base.trace,'Control drift')
  if(k===original.events.length)assert.deepEqual(data,original,'Full player drift')
  let same=required
  while(same<original.trace.length&&isDeepStrictEqual(data.trace[same],original.trace[same]))same++
  const branch=same===original.trace.length&&same===data.trace.length?null:{
    offset:same,original:original.trace[same]??null,alternative:data.trace[same]??null}
  return {result,required,prefix:traceHash(data.trace.slice(0,required)),same,branch}
}

function inputs(){
  const db=trials.readTrial('hard','first')
  assert.equal(db.policy,null)
  const winners=[]
  for(const job of db.jobs){
    const {data,row}=trials.unpack(job)
    assert.deepEqual(row,db.rows[job.j])
    assert.ok(!row.results.control.win)
    if(row.results.trial.win)winners.push({job,row,data,cuts:cuts(data.events)})
  }
  assert.deepEqual(winners.map(t=>t.row.id),db.summary.won)
  assert.ok(winners.length)
  const plan={revision,source:digest(db.summary),group:'hard',mode:'first',fallback:'original',
    model:db.plan.model,tasks:winners.map(({row,cuts})=>({id:row.id,j:row.j,link:row.link,cuts}))}
  const key=digest(plan),tasks=[]
  for(const w of winners)for(const {k,labels} of w.cuts){
    const {id,proof}=w.job,token=digest([key,id,k])
    const file=join(dir,'games',id+'-'+k+'.json.gz')
    tasks.push({w,labels,job:{id,k,proof,token,file}})
  }
  return {plan,key,winners,tasks}
}

function plainNode(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/,
    'Use plain node for independent confirmation')
}
if(workerData?.startsWith?.(tag)){
  plainNode()
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=teamModel()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  else assert.notEqual(M.stats.name,'cachedStats')
  await batch(url,workerData,null,({file,token,k,proof})=>{
    const data=match(M,proof,ctx=>limited(M,ctx,model,k))
    const link=digest([token,data])
    if(repeat){
      const saved=packed(file)
      assert.equal(link,saved.link)
      assert.deepEqual(JSON.parse(JSON.stringify(data)),saved.data)
    }else{
      assert.ok(!existsSync(file))
      compress(file,{data,link})
    }
    return link
  })
}

export async function run({threads=2,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  if(!verify||repeat)plainNode()
  const {plan,key,tasks,winners}=inputs()
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const todo=tasks.filter(t=>!existsSync(t.job.file)).map(t=>t.job)
    if(locked)assert.equal(todo.length,0)
    console.log(JSON.stringify({revision,tasks:tasks.length,todo:todo.length}))
    if(todo.length)await batch(url,tag+key+'/run',todo,null,threads)
    const rows=tasks.map(({w,job,labels})=>{
      const {id,k,token,file}=job,{data,link}=packed(file)
      assert.equal(link,digest([token,data]))
      return {id,k,labels,link,...inspect(w.job,w.data,data,k)}
    })
    write(dir,'rows',rows,locked)
    const wins=rows.filter(t=>t.result.win)
    const replay=tasks.filter((_,j)=>rows[j].result.win).map(t=>t.job)
    const confirmations=wins.map(({id,k,link})=>({id,k,link}))
    if(!locked||repeat){
      console.log(JSON.stringify({uncached:replay.length}))
      const links=await batch(url,tag+key+'/repeat',replay,null,threads)
      assert.deepEqual(links,confirmations.map(t=>t.link))
    }
    write(dir,'confirmed',confirmations,locked)
    const maps=winners.map(({row:{id,seat,players},data})=>{
      const won=wins.filter(t=>t.id===id).map(t=>t.k)
      const events=data.events.map(({offset,round,stage,action},i)=>({k:i+1,offset,round,stage,action}))
      return {id,seat,players,events,won,shortest:won[0]}
    })
    const summary={plan:key,rows:digest(rows),count:rows.length,won:wins.length,
      confirmed:digest(confirmations),maps}
    write(dir,'summary',summary,locked)
    assert.deepEqual(read(join(dir,'summary.json')),summary)
    console.log(JSON.stringify({count:rows.length,confirmed:wins.length,maps:maps.map(({id,won})=>({id,won}))}))
    return {rows,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string',default:'2'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads)})
}
