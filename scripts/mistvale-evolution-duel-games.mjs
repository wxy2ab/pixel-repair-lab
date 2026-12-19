// Same decision, same prefix, two independently planned continuations.
// 'reset' reissues the original action and restarts our queue, exactly
// like 'matrix'. The historical AI is retained as a third control.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {continueFrom} from './mistvale-evolution-fork-chain.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {book,controls} from './mistvale-evolution-duel-book.mjs'

const revision=version([import.meta.url])
const tag='duel-games/'+revision
export function path(group){
  const b=book(group)
  return {b,dir:join(b.dir,'games',revision)}
}
export function evaluate(M,record,chain,path,locked,repeat=false){
  const {base,proof}=record,{seat}=proof.row,{point,arm}=chain.at(-1)
  const input=digest([base.hash,proof,chain])
  if(!existsSync(path))assert.ok(!locked&&!repeat,'Missing game '+path)
  if(!existsSync(path)||repeat){
    const data=continueFrom(M,record,chain)
    const link=digest([input,data])
    if(!repeat)compress(path,{input,link,data})
    else assert.equal(packed(path).link,link)
  }
  const saved=packed(path)
  assert.equal(saved.input,input)
  assert.equal(saved.link,digest([input,saved.data]))
  const result=validate(base,seat,point,arm,saved.data)
  assert.ok(result.complete)
  return {input,link:saved.link,result}
}
if(workerData?.startsWith?.(tag+'/')){
  const M=runtime()
  installKnownForts(M)
  if(workerData===tag+'/cached')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>
    evaluate(M,job.record,job.chain,job.path,job.locked,job.repeat))
}
function list(b,onlyLoss){
  return b.rows.map((r,j)=>({r,j})).filter(({r})=>r.events.length&&(!onlyLoss||!r.original.win))
}
function stats(rows){
  const n=f=>rows.filter(f).length
  const report=(a,b)=>({wins:n(t=>t[a].win),added:n(t=>t[a].win&&!t[b].win),
    lost:n(t=>!t[a].win&&t[b].win),equal:n(t=>t[a].hash===t[b].hash),
    cost:rows.reduce((m,r)=>m+r[a].actions,0)})
  return {all:rows.length,baseline:n(t=>t.original.win),reset:report('reset','original'),
    matrix:report('matrix','original'),paired:report('matrix','reset')}
}
export function readGames(group){
  const {dir,b}=path(group)
  const plan=read(join(dir,'plan.json')),receipt=read(join(dir,'summary.json'))
  assert.equal(plan.source,b.hash)
  assert.equal(receipt.plan,digest(plan))
  const rows=read(join(dir,'results.json'))
  assert.equal(receipt.results,digest(rows))
  assert.deepEqual(stats(rows),receipt.stats)
  return {dir,b,rows,receipt}
}
export async function run({group='train',threads=7,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=12)
  const {dir,b}=path(group),locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    const {key,rows}=controls(group)
    assert.equal(b.plan.key,key)
    const roster=list(b,group!=='train')
    const plan={revision,source:b.hash,arms:['matrix','reset'],tasks:roster.map(({r})=>r.id)}
    write(dir,'plan',plan,locked)
    const folder=join(dir,'traces'),jobs=[]
    for(const {r,j} of roster){
      const record=rows[j]
      assert.equal(record.id,r.id)
      assert.deepEqual(terminal(record.base,r.seat),r.original)
      const {point}=r.events[0]
      assert.notDeepEqual(point.options.matrix,point.options.reset)
      for(const arm of plan.arms)jobs.push({j,record,arm,chain:[{point,arm}],locked,repeat,
        path:join(folder,j+'-'+arm+'.json.gz')})
    }
    console.log(JSON.stringify({dir,eligible:roster.length,jobs:jobs.length}))
    const pending=jobs.filter(t=>repeat||!existsSync(t.path))
    const results=await batch(new URL(import.meta.url),tag+'/'+(repeat?'repeat':'cached'),pending,null,threads)
    const map=new Map(pending.map((t,j)=>[t,results[j]]))
    const out=roster.map(({r,j},i)=>{
      const row={id:r.id,i:r.i,seat:r.seat,players:r.players,terrain:r.terrain,
        original:r.original,links:{},j}
      for(const [k,arm] of plan.arms.entries()){
        const job=jobs[2*i+k]
        assert.equal(job.j,j)
        const t=map.get(job)??evaluate(null,job.record,job.chain,job.path,true)
        row[arm]=t.result
        row.links[arm]=t.link
      }
      return row
    })
    const receipt={plan:digest(plan),results:digest(out),stats:stats(out)}
    write(dir,'results',out,locked)
    write(dir,'summary',receipt,locked)
    console.log(JSON.stringify(readGames(group).receipt))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await run(v)
}
