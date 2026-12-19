// Existing 180-map ledger. Compare like seats and keep improvements
// only after recomputing the entire candidate game in the native engine.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {folder as base} from './mistvale-evolution-pressure-coverage.mjs'
import {improve} from './mistvale-evolution-pressure-ledger.mjs'
import * as trial from './mistvale-evolution-sentinel-trials.mjs'
import * as team from './mistvale-evolution-sentinel-team.mjs'
import * as play from './mistvale-evolution-sentinel-plays.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-coverage','pressure-ledger',
  'sentinel-trials','sentinel-team','sentinel-plays','joint-compare','rendezvous-play','known-forts','runtime']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='sentinel-ledger/'+revision
export const dir=join(play.dir,'ledger',revision)
const inputs={trial,team,play}
if(workerData===tag){
  const M=runtime()
  installKnownForts(M)
  await batch(url,tag,null,({source,job,link})=>{
    const out=inputs[source].finish(M,job)
    assert.equal(link,digest(source==='trial'?[job.key,out]:[job.key,out.data,out.log]))
    return link
  })
}
export function take(record,best){
  if(!improve(record.best,best.result))return null
  const change={id:record.id,previous:record.best,best}
  record.best=best
  return change
}
export async function ledger({threads=2,verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3].includes(threads))
  const prior=read(join(base,'summary.json')),book=read(join(base,'best.json'))
  assert.equal(prior.book,digest(book))
  assert.equal(book.length,540)
  assert.equal(book.filter(t=>t.best?.result.win).length,386)
  const seats=new Map(book.map(t=>[t.id,t]))
  assert.equal(seats.size,540)
  const sources=[],accepted=[],queue=[]
  const sealed=verify||repeat||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    for(const [source,db] of Object.entries(inputs)){
      for(let index=0;index<5;index++){
        const {folder,plan,key,jobs}=db.setup(index)
        const rows=read(join(folder,'rows.json')),summary=read(join(folder,'summary.json'))
        assert.deepEqual(read(join(folder,'plan.json')),plan)
        assert.equal(summary.key,key)
        assert.equal(summary.hash,digest(rows))
        assert.equal(rows.length,jobs.length)
        sources.push([source,index,key,summary.hash])
        for(const [k,job] of jobs.entries()){
          const {row}=db.unpack(job),{i,seat}=job.record.proof.row
          assert.deepEqual(row,rows[k])
          assert.equal(index,Math.floor(i/36))
          const id=i+'-'+seat,result=source==='trial'?row.result:row.actual.result
          const best={source:'sentinel-'+source,mode:job.mode,index,j:job.record.j,link:row.link,result}
          const update=take(seats.get(id),best)
          if(!update)continue
          assert.equal(result.winner,seat)
          accepted.push(update)
          queue.push({source,job,link:row.link})
        }
        console.log(JSON.stringify({source,index,accepted:accepted.length}))
      }
    }
    const plan={revision,parent:prior.book,sources,accepted:digest(accepted),links:queue.map(t=>t.link)}
    write(dir,'plan',plan,sealed)
    if((repeat||!sealed)&&queue.length)await batch(url,tag,queue,null,threads)
    const maps=[...Map.groupBy(book,t=>t.id.split('-')[0]).values()]
    assert.equal(maps.length,180)
    const wins=b=>b.filter(t=>t.best?.result.win).length
    const summary={plan:digest(plan),book:digest(book),added:accepted.filter(t=>!t.previous).map(t=>t.id),
      improved:accepted.filter(t=>t.previous).map(t=>t.id),solved:wins(book),
      players:Object.fromEntries([2,3,4].map(n=>[n,wins(maps.filter(g=>g.length===n).flat())])),
      all:maps.filter(g=>wins(g)===g.length).length,any:maps.filter(g=>wins(g)>0).length}
    assert.equal(summary.solved,386+summary.added.length)
    for(const [name,value] of Object.entries({accepted,best:book,summary}))write(dir,name,value,sealed)
    console.log(JSON.stringify({dir,...summary}))
    return {dir,book,summary,accepted}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await ledger({...v,threads:Number(v.threads??2)})
}
