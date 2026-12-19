// Read only already committed search tasks. One random duel seat per River
// board. Program controls are unconditional replays against the same rival.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {packed,version,root,unpack} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {environmentKey} from './mistvale-evolution-quota-source.mjs'
import {opening,load,localRow,river,home as prior} from './mistvale-evolution-rank-repair-cohort.mjs'
export const source=version([import.meta.url,'mistvale-v13-auto-jobs.mjs',
  ...['rank-repair-cohort','quota-source','quota-labels','jobs','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const home=join(root,'training/mistvale/evolution/tempo-duel')
export const train=Array.from({length:18},(_,j)=>j+5),test=[23,24,25,26]
const archive='0aa4bee5f78f0c3318360a10f7796b6148d8dbb93b420e9bba0435ecf7a5cf7a'
export const get=(path,k)=>read(join(path,k+'.json'))
export function commit(path,k,data,verify){
  const file=join(path,k+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(data),'Changed '+k)
  else save(file,data)
}
const sourceFolder=k=>join(home,'source',source,String(k))
const seal=path=>existsSync(join(path,'seal.json'))
export function short(a){
  if(!a)return ''
  return [a.kind,a.op,a.type,a.item,a.skill].filter(v=>v!==undefined).join('/')
}
export function first(a,b,seat){
  let j=0
  while(j<a.length&&j<b.length&&JSON.stringify(a[j])===JSON.stringify(b[j]))j++
  if(j===a.length&&j===b.length)return null
  assert.equal(a[j][0],seat)
  assert.equal(b[j][0],seat)
  assert.equal(a[j][1],b[j][1])
  const old=a[j][2],next=b[j][2]
  const spend=t=>['recruit','hireHero','economy','use','bond','buy','equip'].includes(t.kind)
  const family=spend(next)?next.kind:spend(old)?'omit-'+old.kind:next.kind
  return {j,round:a[j][1],family,from:short(old),to:short(next),old,next}
}
function score(v){
  return {win:v.win,hash:v.hash,timeout:v.timeout,score:v.score}
}
function change(a,b,seat,result,cost){
  const pivot=first(a,b,seat)
  assert.equal(!pivot,traceHash(a)===result.hash)
  return {...score(result),cost,pivot}
}
export function context(job,plan){
  const {seat,config:c}=job
  return {seat,race:c.races[seat],fog:c.fog,mode:c.mode,victory:c.victory,size:c.size,
    cap:c.townLimits?.actions??0,program:plan.plans[0],family:plan.experiment.family}
}
function derive(k,job,env,a,j){
  const {seat,rival,i}=job
  assert.equal(job.config.sides,2)
  const {search,play,pool,plan}=a
  const row=localRow(k,job,search),base=row.root
  assert.equal(row.terrain,j.terrain)
  assert.deepEqual({...score(base),cost:row.trace.length},j.base)
  assert.equal(job.config.seed,j.seed)
  const duel={k,i,seat,rival,terrain:j.terrain,ctx:context(job,plan),root:j.prefix.root,base:j.base}
  assert.deepEqual(plan.plans[0],j.prefix.program)
  assert.deepEqual(plan.experiment,j.prefix.experiment)
  const {probe,...task}=job
  for(const [name,arm,weights] of [['program','0',{...pool.champion,program:plan.plans[0]}],
    ['patch','experiment',{...pool.champion,...plan.experiment.patch}]]){
    const key=digest([play,'play',task,weights,undefined])
    const r=unpack({key,job:task,file:join(stagePath(river,k),'program',i+'-'+arm+'.json.gz')})
    assert.equal(row.terrain,r.terrain)
    assert.equal(traceHash(r.trace),r.outcome.hash)
    assert.equal(r.outcome.win,r.result.winner===seat)
    const x=change(row.trace,r.trace,seat,r.outcome,r.trace.length)
    const {pivot,...result}=x
    assert.deepEqual(result,j[name==='program'?'economy':'tactic'])
    duel[name]=x
  }
  // Later proposals are selected adaptively. Only the first is a
  // legitimate candidate for a one-try planner on the finished parent.
  const edits=[]
  let priorTrace=row.trace
  for(const [n,t] of row.trials.entries()){
    const now=priorTrace.slice(0,t.offset).concat(t.suffix)
    assert.equal(traceHash(now),t.after.hash)
    const revision=change(priorTrace,now,seat,t.after,t.cost.actions)
    assert.equal(revision.hash,j.chain[n].hash)
    assert.equal(t.accepted,j.chain[n].accepted)
    if(revision.pivot)assert.ok(revision.pivot.j>=t.offset)
    edits.push({...revision,parent:t.parent,kind:t.kind,from:t.b.name,to:t.a.name,at:t.at,round:t.round,
      prefix:t.prefix,offset:t.offset,before:t.parent<0?base.win:row.trials[t.parent].after.win,
      baseline:t.baseline.hash,source:t.parent<0?base.hash:row.trials[t.parent].after.hash,
      accepted:t.accepted})
    if(t.accepted)priorTrace=now
  }
  assert.ok(!edits.length||edits[0].parent===-1)
  duel.edits=edits
  return duel
}
export function recover(k,env=environmentKey(),verify=false){
  assert.ok(train.includes(k)||test.includes(k))
  const d=sourceFolder(k),locked=verify||seal(d)
  const priorDir=join(prior,'source',archive,'stage-'+k)
  const summary=get(priorDir,'summary'),jobs=packed(join(priorDir,'games.json.gz'))
  const a=opening(k,env),old=load(k,'summary')
  assert.equal(old.source,env.source)
  assert.equal(old.hashes.prev,a.previous)
  assert.equal(old.stage,k)
  assert.deepEqual(summary,{revision:archive,stage:k,commit:digest(old),hash:digest(jobs)})
  assert.equal(jobs.length,128)
  const rows=a.jobs.filter(t=>t.config.sides===2).map(t=>derive(k,t,env,a,jobs[t.i]))
  assert.equal(rows.length,jobs.filter(t=>t.prefix.sides===2).length)
  const receipt={source,k,inputs:digest(summary),hash:digest(rows)}
  commit(d,'rows',rows,locked)
  commit(d,'seal',receipt,locked)
  return rows
}
export function loadBlock(k){
  assert.ok(train.includes(k)||test.includes(k))
  const d=sourceFolder(k),receipt=get(d,'seal'),rows=get(d,'rows')
  assert.equal(receipt.source,source)
  assert.equal(receipt.k,k)
  assert.equal(receipt.hash,digest(rows))
  assert.equal(receipt.inputs,digest(get(join(prior,'source',archive,'stage-'+k),'summary')))
  return {receipt,rows}
}
export function build(indices,verify=false){
  const env=environmentKey()
  for(const k of indices){
    const n=recover(k,env,verify).length
    console.log('Verified',k,n)
  }
}
if(import.meta.main)build(train,process.argv.includes('--verify'))
