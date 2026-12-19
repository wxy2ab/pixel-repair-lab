// Training controls only. Prepare a public offer from a chronological
// replay. A later observation can never change the first offer.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {scan,source} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {hard} from './mistvale-evolution-fork-hard.mjs'
import {dir as recovery} from './mistvale-evolution-race-recover.mjs'
import {tracker,offer} from './mistvale-evolution-duel-offer.mjs'

const revision=version([import.meta.url,...['role-matrix','role-moves','role-effects','duel-menu',
  'duel-offer','race-view','fork-source','fork-hard','fork-chain','fork-play','rank-cache',
  'known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='duel-book/'+revision
export const home=join(root,'training/mistvale/evolution/duels',revision)
export const cutoff='d83647d8bc2e382a9047ff505d3fe521273fe524190a8e7e7fbfc49d10a6e2d5'
export function controls(group){
  assert.ok(['train','test','hard'].includes(group))
  if(group==='hard'){
    const receipt=read(join(recovery,'history',cutoff+'.json'))
    assert.equal(digest(receipt),cutoff)
    const cohort=hard()
    const rows=receipt.remaining.map(id=>cohort.rows.find(t=>t.id===id))
    assert.equal(rows.length,78)
    return {key:digest([cohort.key,cutoff]),rows}
  }
  const sources=(group==='train'?[0,1]:[2]).map(j=>source('search-'+j,{worker:true}))
  const rows=sources.flatMap(db=>db.tasks.map(t=>{
    const r=db.load(t)
    assert.equal(r.proof.row.rival,'v1312')
    assert.equal(r.proof.row.split,'search')
    return {id:'train-'+t.i+'/'+t.seat,...r}
  }))
  return {key:digest(sources.map(s=>s.key)),rows}
}
export function observe(M,record,after=-1,cap=3){
  const state=tracker(),events=[]
  scan(record,({offset,round,action,view})=>{
    if(offset<=after||events.length>=cap||round===events.at(-1)?.round)return
    const t=offer(M,view,action,state)
    if(!t)return
    const {original,action:proposed,context:board,...other}=t
    const point={offset,round,original,context:{gold:view.gold[0]},
      options:{reset:[original],matrix:[proposed]}}
    events.push({point,round,board,...other})
  },['attack','skill'])
  return {state,events}
}
function sample(M,r){
  const {id,base,proof:{row:{i,seat,config,rival}}}=r
  const {state,events}=observe(M,r)
  return {id,i,seat,players:config.races.length,rival,terrain:base.terrain,original:terminal(base,seat),state,events}
}
if(workerData===tag){
  const M=runtime()
  installRankCache(M)
  await batch(new URL(import.meta.url),tag,null,record=>sample(M,record))
}
export function book(group){
  const dir=join(home,group),plan=read(join(dir,'plan.json')),file=packed(join(dir,'offers.json.gz'))
  assert.equal(plan.revision,revision)
  assert.equal(plan.group,group)
  assert.equal(digest([plan,file.rows]),file.hash)
  assert.deepEqual(file.rows.map(r=>[r.id,r.original.hash]),plan.tasks)
  return {dir,plan,...file}
}
export async function prepare({group='train',threads=6,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=12)
  const dir=join(home,group)
  assert.ok(['train','test','hard'].includes(group))
  const release=verify?()=>{}:lock(dir)
  try{
    const {key,rows}=controls(group)
    const plan={group,revision,key,tasks:rows.map(r=>[r.id,r.base.hash])}
    const path=join(dir,'offers.json.gz')
    write(dir,'plan',plan,verify)
    if(verify||!existsSync(path)){
      const data=await batch(new URL(import.meta.url),tag,rows,null,threads)
      const hash=digest([plan,data])
      if(!verify)compress(path,{rows:data,hash})
      assert.equal(book(group).hash,hash)
    }
    const b=book(group)
    const n=b.rows.filter(r=>r.events.length)
    console.log(JSON.stringify({dir,group,all:rows.length,first:n.length,
      second:n.filter(r=>r.events.length>1).length,nonnegative:n.filter(r=>r.events[0].gap>=0).length,
      offeredLosses:n.filter(r=>!r.original.win).length,hash:b.hash}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await prepare(v)
}
