// Search maps only. One native truce(base) self-play trajectory per map.
// The two challengers independently replace each physical seat in turn.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {empty} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {compress,packed,version,environment,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {game,check,native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {bind,rule} from './mistvale-evolution-harbor-river-policy.mjs'

export const home=join(root,'training/mistvale/evolution/harbor-river')
const url=new URL(import.meta.url),prefix='harbor-river/'
const revision=version([url.href,...Array.from(sources('mistvale-evolution-truce-play.mjs')).sort(),
  'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs','mistvale-v13-auto-search.mjs',
  ...['toll-eval-control','detach-eval-control','relief-eval-engine','known-forts','beacon-orders',
    'adaptive-driver','adaptive-menu','reactive-format','harbor-river-policy','routing-boards'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const file=(dir,{i,seat,arm})=>join(dir,'games',[i,seat??'all',arm].join('-')+'.json.gz')
export function design(index=43){
  assert.ok(Number.isSafeInteger(index)&&index>=43&&index<8192)
  const input=trainingBoards(index,{worker:true})
  const maps=[]
  for(const task of input.tasks){
    if(task.seat)continue
    const {row:{i,terrain,config,split},pool}=input.load(task)
    assert.equal(split,'search')
    assert.deepEqual(pool.champion,empty())
    assert.ok(config.seed>0&&config.seed<0x80000000)
    if(config.victory==='leaders')maps.push({i,terrain,config})
  }
  for(const n of [2,3,4])assert.equal(maps.filter(t=>t.config.sides===n).length,6)
  const jobs=maps.flatMap(({i,config})=>[{i,seat:null,arm:'staged'},
    ...config.races.flatMap((_,seat)=>['base','shared'].map(arm=>({i,seat,arm})))])
  const weights={intent:frozen().model.x,shared:core().shared}
  const domain=digest(['all-truce(base)',environment(),revision,weights,empty(),'leaders'])
  const plan={revision,domain,rule,index,split:'search',input:input.hash,engine:environment(),
    referee:'native; installKnownForts; checked; stream 0; truce(base) on all other seats',
    base:empty(),weights:digest(weights),maps,jobs,
    evaluation:'base vs shared crossover; staged replaces all. Reset for new opponent. Prior training routing 0-13. No official promotion.'}
  const key=digest(plan),dir=join(home,'trial',key)
  return {key,dir,plan,weights,jobs}
}
export function driver(mode,domain){
  assert.ok(['base','shared'].includes(mode))
  return (M,ctx)=>{
    const model={memory:{},weights:empty()}
    const routes={2:mode,3:mode,4:mode}
    return bind({domain,routes},domain,{base:v=>M.v1313Turn(v,model),shared:ctx.fallback})
  }
}
function execute(M,db,job,verify,repeat){
  const {key,plan,dir,weights}=db,{i,seat,arm}=job
  const path=file(dir,job),map=plan.maps.find(t=>t.i===i)
  const run=()=>game(M,weights,map,seat,seat===null?null:driver(arm,plan.domain))
  const request=digest([key,map,job])
  let fresh=false
  if(!existsSync(path)){
    assert.ok(!verify,'Missing game')
    const one=run(),receipt=check(M,map,one,seat)
    compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    fresh=true
  }
  const {request:q,one,receipt,link}=packed(path)
  assert.equal(q,request)
  assert.equal(link,digest([q,one,receipt]))
  if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
  if(repeat)assert.equal(digest(run()),digest(one))
  const {result,hash,trace,combat,repairs}=one.data
  return {...job,link,combat,hash,winner:result.winner,timeout:result.reason==='timeout',
    orders:trace.length,repairs:repairs.length,ownRepairs:repairs.filter(t=>t.seat===seat).length}
}
export function pairs(db,scores){
  assert.deepEqual(scores.map(({i,seat,arm})=>({i,seat,arm})),db.jobs)
  const rows=[]
  for(const {i,terrain,config} of db.plan.maps){
    const trials=scores.filter(t=>t.i===i)
    assert.equal(new Set(trials.map(t=>t.combat)).size,1)
    for(const [seat] of config.races.entries()){
      const row={i,terrain,seat,players:config.sides}
      for(const arm of ['base','shared','staged']){
        const g=trials.find(t=>t.arm===arm&&(arm==='staged'?t.seat===null:t.seat===seat))
        row[arm]={win:g.winner===seat,timeout:g.timeout,hash:g.hash}
      }
      rows.push(row)
    }
  }
  return rows
}
if(!isMainThread&&workerData?.startsWith?.(prefix)){
  const [,index,key]=workerData.split('/')
  const db=design(Number(index)),M=native()
  assert.equal(db.key,key)
  installKnownForts(M)
  await batch(url,workerData,null,({job,verify,repeat})=>execute(M,db,job,verify,repeat))
}
export async function run({index=43,threads=2,verify=false,repeat=false}={}){
  assert.ok(threads===1||threads===2)
  const db=design(index),{key,jobs,dir,plan}=db
  const release=verify?()=>{}:lock(dir)
  try{
    const closed=existsSync(join(dir,'summary.json'))
    write(dir,'plan',plan,verify||closed)
    write(dir,'weights',db.weights,verify||closed)
    const tasks=jobs.map(job=>({job,verify:verify||closed,repeat}))
    console.log(JSON.stringify({key,index,dir,n:jobs.length,threads,verify,repeat}))
    const scores=await batch(url,prefix+index+'/'+key,tasks,null,threads)
    const rows=pairs(db,scores)
    const summary={key,n:jobs.length,maps:plan.maps.length,seats:rows.length,hash:digest(rows),scores:digest(scores)}
    for(const [k,v] of Object.entries({scores,rows,summary}))write(dir,k,v,verify||closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string',default:'43'},threads:{type:'string',default:'2'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,index:Number(v.index),threads:Number(v.threads)})
}
