// Inactive on BOTH economic branches. Reconstruct the original decision
// menus with every override disabled and verify the entire trajectory
// before applying the same two-edit search used for the stalled panels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {version,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {checkedBook} from './mistvale-evolution-entry-archive.mjs'
import {solve} from './mistvale-evolution-mandate-stalled.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['mandate-chain','mandate-reopen','mandate-stalled','duty-hard',
  'reactive-play','known-forts','rank-cache','entry-archive'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const previous='cd9687608e48f8c34b182768474f96b1c16dfcdd754f868e15177874a535fc92'
const tag='mandate-opening/'+revision+'/'
export function cohort(book){
  const indexed=Map.groupBy(book.attempts,t=>t.id)
  return book.remaining.filter(id=>{
    const tests=indexed.get(id)
    assert.deepEqual(tests.map(t=>t.arm),[0,1])
    return tests.every(t=>!t.formation)
  })
}
function evaluate(t,mode){
  const path=join(t.dir,'baseline',t.id+'.json.gz')
  if(!existsSync(path)&&mode==='run'){
    const data=playRules(t.proof,0,()=>0)
    compress(path,{data,link:digest([t.key,data])})
  }
  const {data,link}=packed(path)
  assert.equal(digest([t.key,data]),link)
  for(const k of ['terrain','combat','hash','trace','result'])assert.deepEqual(data[k],t.base[k])
  const job={...t,base:data,key:digest([t.key,link])}
  return {link,...solve(job,mode)}
}
if(workerData?.startsWith?.(tag)){
  const mode=workerData.slice(tag.length)
  installKnownForts(M)
  if(mode==='run')installRankCache(M)
  await batch(url,workerData,null,t=>digest(evaluate(t,mode)))
}
export async function run({threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=5)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=checkedBook(previous,read(join(home,'recovery',previous,'summary.json')))
  const ids=cohort(prior),db=hard()
  const input=db.rows.filter(r=>ids.includes(r.id))
  assert.deepEqual(input.map(t=>t.id),ids)
  const plan={revision,previous,source:db.key,ids,cap:2,tasks:input.map(t=>[digest(t.proof),t.base.hash])}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/mandate-opening',key)
  const jobs=input.map(({id,proof,base})=>({id,proof,base,dir,key:digest([key,id]),cap:plan.cap}))
  const sealed=repeat||verify||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=repeat?jobs.filter(t=>evaluate(t,'verify').best.win):sealed?[]:jobs
    console.log(JSON.stringify({key,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'repeat':'run'),todo,null,threads)
    const rows=jobs.map(t=>evaluate(t,'verify'))
    const summary={key,hash:digest(rows),count:rows.length,attempts:rows.reduce((a,t)=>a+t.attempts.length,0),
      wins:rows.filter(t=>t.best.win).map(t=>t.id)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {key,dir,rows,summary,jobs}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
