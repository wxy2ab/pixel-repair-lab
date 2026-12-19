import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,compress,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'

export const home=join(root,'training/mistvale/evolution/tideline')
export const opponent=version(['pairs','growth','weights','policy'].map(k=>'../games/mistvale/v1312-'+k+'.js'))
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-base.mjs')])
const tag='tideline/'+revision
export function validate(maps,split){
  assert.ok(maps.length&&['search','dev'].includes(split))
  for(const m of maps){
    assert.equal(m.players,m.config.sides)
    assert.deepEqual(m.seats,m.config.races.map((_,j)=>j))
    assert.ok(m.config.seed>0&&m.config.seed<0xc0000000)
    assert.equal(m.config.seed>=0x80000000,split==='dev')
  }
  for(const f of [t=>t.i,t=>t.config.seed,t=>t.terrain])assert.equal(new Set(maps.map(f)).size,maps.length)
}
export async function sample(first,last){
  assert.ok(Number.isSafeInteger(first)&&Number.isSafeInteger(last)&&first>=136&&last>=first&&last<=180)
  const {trainingBoards}=await import('./mistvale-evolution-routing-boards.mjs')
  const maps=[]
  for(let index=first;index<=last;index++){
    const b=trainingBoards(index,{worker:true})
    for(const t of b.tasks.filter(t=>!t.seat)){
      const {row:{config,i,terrain,split}}=b.load(t)
      assert.equal(split,'search')
      maps.push({index,i,config,terrain,players:t.players,seats:config.races.map((_,j)=>j)})
    }
  }
  validate(maps,'search')
  return maps
}
export function mode(m){
  const {victory,townLimits}=m.config
  return victory+'-'+(townLimits?.actions?'limited':'open')
}
export function setup(maps,split='search'){
  validate(maps,split)
  const plan={revision,engine:environment(),opponent,maps,split,reference:'V13.12 all seats, shared public observer, no seed'}
  const key=digest(plan),dir=join(home,'base',key)
  return {plan,key,dir}
}
export function runOne(M,mask,map,seat,arm,dir,key,driver,verify,again){
  const file=path(dir,map,seat,arm),fresh=!existsSync(file)
  const play=()=>game(M,mask,map,seat,driver)
  if(fresh){
    assert.ok(!verify)
    const request=digest([key,map.i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(dir,key,map,seat,arm)
  const {one,receipt}=item
  assert.equal(one.data.repairs.length,0)
  assert.equal(one.data.hash,receipt.hash)
  if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
  if(again)assert.equal(digest(one),digest(play()))
  return item
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  batch(url,tag,null,({i,dir,key,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision],[key,revision])
    }
    const map=plan.maps.find(t=>t.i===i)
    const {one,link}=runOne(M,mask,map,null,'base',dir,key,null,verify,again)
    const {data:d}=one
    return {i,link,mode:mode(map),combat:d.combat,actions:d.trace.length,results:map.seats.map(k=>terminal(d,k))}
  })
}
export async function baseline(maps,split,verify=false,again=false){
  const {plan,key,dir}=setup(maps,split)
  const closed=verify||again||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,n:maps.length,split}))
    const jobs=maps.map(t=>({i:t.i,dir,key,verify:closed,again}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||5))
    const summary={key,hash:digest(rows),maps:rows.length,seats:rows.flatMap(t=>t.results).length,
      orders:rows.reduce((n,t)=>n+t.actions,0)}
    write(dir,'rows',rows,closed);write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
    return {plan,key,dir,rows}
  }finally{release()}
}
if(import.meta.main&&isMainThread)
  await baseline(await sample(+process.argv[2],+process.argv[3]),'search',process.argv.includes('--verify'),process.argv.includes('--rerun'))
