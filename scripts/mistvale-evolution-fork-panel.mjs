// Each block has a fixed denominator. Save each completed continuation
// before moving to the next, including interrupted and losing attempts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {points} from './mistvale-evolution-fork-points.mjs'
import {rollout,terminal,validate} from './mistvale-evolution-fork-play.mjs'

export const home=join(root,'training/mistvale/evolution/fork')
const tag='fork-points/'
export function setup(group,worker=false){
  const db=source(group,{worker})
  const files=['fork-play','fork-points','fork-hero','fork-formation','fork-push','fork-source',
    'adaptive-driver','known-forts','rank-cache'].map(s=>'mistvale-evolution-'+s+'.mjs')
  const config={group,input:db.key,revision:version([import.meta.url,...files]),tasks:db.tasks}
  const dir=join(home,group)
  return {db,config,dir,key:digest(config)}
}
function trial(env,M,task,verify,replay){
  const record=env.db.load(task)
  const {base,proof}=record
  const candidates=points(M,record)
  const original=terminal(base,task.seat)
  const cases=[]
  for(const point of candidates){
    const results={original},trace={}
    for(const arm of Object.keys(point.options)){
      const input=digest([env.key,task,base.hash,point,arm])
      const file=join(env.dir,'games',input+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!verify&&!replay,'Missing continuation')
        const data=rollout(M,record,point,arm)
        compress(file,{data,link:digest([input,data])})
      }
      const {data,link}=packed(file)
      assert.equal(digest([input,data]),link)
      if(replay)assert.equal(digest([input,rollout(M,record,point,arm)]),link)
      results[arm]={...validate(base,task.seat,point,arm,data),input,link}
      trace[arm]=data.trace
    }
    if(trace.duo)assert.deepEqual(trace.duo.slice(0,point.offset+2),trace.trio.slice(0,point.offset+2))
    cases.push({point,results})
  }
  const {rival,config}=proof.row
  return {...task,rival,race:config.races[task.seat],original,cases}
}
if(workerData?.startsWith?.(tag)){
  const [,group,key,replay]=workerData.split('/')
  const env=setup(group,true)
  assert.equal(env.key,key)
  const M=runtime()
  installKnownForts(M)
  if(!Number(replay))installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({task,verify})=>trial(env,M,task,verify,!!Number(replay)))
}
export async function panel({group='7',start=0,count=1,threads=5,verify=false,replay=false}={}){
  assert.ok([threads,count,start].every(Number.isSafeInteger)&&threads>0&&threads<=16&&count>0&&start>=0)
  const env=setup(group)
  const {dir,config,key}=env
  const width=group==='7'?32:27
  assert.ok(start+count<=config.tasks.length/width)
  const release=verify||replay?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify||replay)
    for(let block=start;block<start+count;block++){
      const tasks=config.tasks.slice(block*width,(block+1)*width)
      const name='block-'+block
      const locked=verify||replay||existsSync(join(dir,name+'.json'))
      console.log(JSON.stringify({group,block,key,locked}))
      const list=tasks.map(task=>({task,verify:locked})).sort((a,b)=>b.task.players-a.task.players)
      const data=await batch(new URL(import.meta.url),tag+group+'/'+key+'/'+Number(replay),list,null,threads)
      const rows=tasks.map(t=>data.find(r=>r.i===t.i&&t.seat===r.seat))
      const book={key,block,hash:digest(rows),rows}
      write(dir,name,book,locked)
      const cases=rows.flatMap(r=>r.cases)
      console.log(JSON.stringify({group,block,cases:cases.length,counts:Object.fromEntries(
        ['hero','formation','duo','trio'].map(arm=>{
          const pairs=cases.filter(t=>t.results[arm])
          const n=name=>pairs.filter(t=>t.results[name].win).length
          return [arm,[pairs.length,n('original'),n(arm)]]
        }))}))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},start:{type:'string'},
    count:{type:'string'},verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['threads','start','count'])if(k in v)v[k]=Number(v[k])
  await panel(v)
}
