// Append only confirmed improvements on the same first 180 maps.
// A fresh run of every accepted game must reproduce ALL commands.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {dir as coverage} from './mistvale-evolution-vanguard-coverage.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {pilot} from './mistvale-evolution-pressure-policy.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-games','pressure-policy',
  'pressure-fit','rendezvous-play','reactive-format','joint-compare','vanguard-coverage','vanguard-followup']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(trials.dir,'ledger',revision)
const tag='pressure-record/'+revision
if(workerData===tag){
  const M=runtime(),{model}=frozen()
  installKnownForts(M)
  await batch(url,tag,null,({proof,policy,key,link})=>{
    const choose=shared(policy)
    const data=match(M,proof,ctx=>pilot(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},model))
    assert.equal(link,digest([key,data]))
    return link
  })
}
export function improve(previous,candidate){
  return candidate.win&&(!previous||preferred(previous.result,candidate)===candidate)
}
export function initial(){
  const key='45c06bbabc789bd08acff0d50a95be2d9a4012f7d3d8e9ee130fb92de87c4e22'
  const folder=join(coverage,'next',key),get=k=>read(join(folder,k+'.json'))
  const summary=get('summary'),book=get('best')
  assert.equal(summary.key,key)
  assert.equal(summary.book,'f918d357769cdacb743e8f7603286454a5e2cb2c34f05c730f0708f288702a80')
  assert.equal(summary.book,digest(book))
  assert.equal(book.length,540)
  assert.equal(book.filter(t=>t.best?.result.win).length,383)
  return {book,key:summary.book}
}
export async function ledger({until=4,threads=2,verify=false,repeat=false}={}){
  assert.ok([3,4].includes(until))
  assert.ok([1,2,3].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const base=initial(),records=new Map(base.book.map(t=>[t.id,t]))
  let parent=base.key
  for(let k=3;k<=until;k++){
    const group='search-'+k,folder=join(dir,group),db=trials.readTrial(group,'divert')
    const accepted=[],queue=[]
    for(const job of db.jobs){
      const {row,data}=trials.unpack(job)
      assert.deepEqual(row,db.rows[job.j])
      const id=row.i+'-'+row.seat,record=records.get(id)
      assert.ok(record)
      assert.equal(Math.floor(row.i/36),k)
      const result=row.results.trial,previous=record.best
      if(!improve(previous,result))continue
      assert.equal(data.events.length,1)
      const {action,original,round}=data.events[0]
      const best={source:'pressure',index:k,j:row.j,link:row.link,result}
      accepted.push({id,previous,best,round,original,action})
      record.best=best
      queue.push({key:job.key,proof:job.proof,policy:db.policy,link:row.link})
    }
    const locked=verify||existsSync(join(folder,'summary.json'))
    const plan={revision,parent,forecast:frozen().key,source:db.summary.hash,jobs:queue.map(t=>t.link)}
    if((!locked||repeat)&&queue.length)await batch(url,tag,queue,null,threads)
    const book=[...records.values()]
    const solved=book.filter(t=>t.best?.result.win)
    const maps=[...Map.groupBy(book,t=>t.id.split('-')[0]).values()]
    assert.equal(maps.length,180)
    const summary={plan:digest(plan),hash:digest(accepted),book:digest(book),
      added:accepted.filter(t=>!t.previous).map(t=>t.id),improved:accepted.filter(t=>t.previous).map(t=>t.id),
      solved:solved.length,all:maps.filter(g=>g.every(t=>t.best?.result.win)).length,
      any:maps.filter(g=>g.some(t=>t.best?.result.win)).length}
    for(const [name,data] of Object.entries({plan,accepted,best:book,summary}))write(folder,name,data,locked)
    console.log(JSON.stringify({folder,...summary}))
    parent=summary.book
  }
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await ledger({...v,threads:Number(v.threads??2),until:Number(v.until??4)})
}
