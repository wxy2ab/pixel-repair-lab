// Training only. A second pass replays every change of win/loss with
// acceleration disabled, including the original commands up to the pivot.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,setup,original,dependencies} from './mistvale-evolution-compass-games.mjs'
import {rally} from './mistvale-evolution-compass-muster.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...[...dependencies,'compass-muster','compass-zones',
  'compass-games','adaptive-driver','council-games','pressure-hold'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='muster/'+revision
export function available(log){
  return log.some(t=>!t.contact&&t.teams[0]?.seen&&t.commands.some(e=>e.stage==='deploy'&&e.side===t.teams[0].side))
}
export function result(base,data,moves,seat){
  const events=data.events.filter(e=>e.stage==='muster')
  assert.equal(events.length,moves.length)
  if(!events.length){
    assert.equal(base.hash,data.hash)
    return
  }
  const {offset}=events[0]
  assert.equal(traceHash(base.trace.slice(0,offset)),traceHash(data.trace.slice(0,offset)))
  assert.deepEqual(base.trace[offset],[seat,moves[0].round,moves[0].prior])
  for(const [j,e] of events.entries()){
    const t=moves[j]
    assert.equal(t.prior.id,t.action.id)
    assert.equal(t.prior.kind,'move')
    assert.notDeepEqual(t.prior,t.action)
    assert.equal(t.role,e.role)
    assert.deepEqual(t.action,e.action)
    assert.ok(e.round<moves[0].round+3)
    assert.ok(events.filter(a=>a.round===e.round).length<=2)
  }
}
function inspect(task,record,src){
  const {t,r,key}=task,{proof}=src,base=original(task,src)
  assert.equal(record.link,digest([key,record.moves,record.data]))
  const {moves,data}=record
  if(data)result(base,data,moves,t.seat)
  else assert.ok(!moves.length&&!task.play)
  const after=data?check({proof,base},data):r.results.staged
  return {i:r.i,seat:r.seat,players:r.players,terrain:r.terrain,link:record.link,moves,
    before:r.results.staged,after}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),intent=frozen().model.x,get=input(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,task=>{
    const {key,file,t}=task,src=get(t),moves=[]
    const data=match(M,src.proof,ctx=>rally(M,parent(ctx,src.env.config.policy),intent,m=>moves.push(m)))
    const link=digest([key,moves,data])
    inspect(task,{moves,data,link},src)
    if(repeat)assert.equal(link,packed(file).link)
    else{assert.ok(!existsSync(file));compress(file,{link,moves,data})}
    return link
  })
}
export async function run({index=12,threads=3,repeat=false,verify=false}={}){
  assert.ok(Number.isInteger(index)&&index>=8&&Number.isInteger(threads)&&threads>=1&&threads<=5)
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  const db=setup(index),plan={revision,index,base:db.key,model:frozen().seal.key,maps:db.plan.maps}
  const key=digest(plan),dir=join(home,'muster',key)
  const sealed=repeat||verify||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const tasks=db.tasks.map(q=>{
      const {log,link}=packed(q.t.file)
      assert.equal(link,q.r.link)
      return {...q,play:available(log),key:digest([key,q.key]),file:join(dir,'games',q.r.i+'-'+q.r.seat+'.json.gz')}
    })
    const get=input()
    const read=task=>inspect(task,task.play?packed(task.file):
      {link:digest([task.key,[],null]),data:null,moves:[]},get(task.t))
    const todo=tasks.filter(t=>{
      if(!t.play)return false
      if(sealed)assert.ok(existsSync(t.file))
      if(!repeat)return !existsSync(t.file)
      const r=read(t)
      return r.before.win!==r.after.win
    }).sort((a,b)=>b.r.results.staged.actions-a.r.results.staged.actions)
    console.log(JSON.stringify({dir,index,todo:todo.length}))
    const links=todo.length?await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads):[]
    const rows=tasks.map(read)
    const count=f=>rows.filter(f).length
    const summary={key,hash:digest(rows),n:rows.length,tested:tasks.filter(t=>t.play).length,
      changed:count(t=>t.moves.length),prior:count(t=>t.before.win),wins:count(t=>t.after.win),
      gained:count(t=>t.after.win&&!t.before.win),lost:count(t=>!t.after.win&&t.before.win),
      timeout:[count(t=>t.before.timeout),count(t=>t.after.timeout)]}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat)write(dir,'verified',{hash:digest(summary),links})
    console.log(JSON.stringify(summary))
    return {dir,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,index:Number(v.index??12),threads:Number(v.threads??3)})
}
