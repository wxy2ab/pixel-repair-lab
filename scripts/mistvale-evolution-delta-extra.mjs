// All 27 previously unresolved physical seats receive all six additional
// investment sequences, regardless of any new win in the main experiment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check,control} from './mistvale-evolution-toll-eval-control.mjs'
import {setup as full} from './mistvale-evolution-bay-complete.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {book as history} from './mistvale-evolution-delta-hard-index.mjs'
import {home} from './mistvale-evolution-delta-games.mjs'
import {options,invest} from './mistvale-evolution-delta-equip.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-hard-index','delta-games','delta-policy','delta-cover','delta-equip',
  'toll-eval-control','harbor-contact','bay-data','fork-play','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='delta-extra/'+revision
export const file=(dir,j)=>join(dir,'games',[j.i,j.seat,j.name].join('-')+'.json.gz')
const id=t=>t.i+'/'+t.seat
export function setup(){
  const src=history()
  const inputs=src.rows.filter(t=>!t.wins.length).map(({i,index,seat,players,terrain})=>({i,index,seat,players,terrain}))
  assert.deepEqual(inputs.map(id),src.pending)
  const plan={revision,inputs,options,source:src.key,weights:src.plan.weights,split:'search'}
  const key=digest(plan),dir=join(home,'extra',key)
  return {dir,key,plan,src}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({dir,key,j,map,verify})=>{
    if(!weights){
      weights=get(dir,'weights')
      const p=get(dir,'plan')
      assert.deepEqual([digest(p),digest(weights),options,revision],[key,p.weights,p.options,p.revision])
    }
    const request=digest([key,j,map]),path=file(dir,j)
    const play=()=>game(M,weights,map,j.seat,(M,ctx,spec,record)=>
      invest(M,ctx,control(M,ctx,spec),record,options[j.name]))
    const fresh=!existsSync(path)
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,j.seat)
      compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {link,one,receipt,request:ref}=packed(path)
    assert.deepEqual([link,ref,one.data.terrain,one.data.combat],
      [digest([request,one,receipt]),request,j.terrain,j.combat])
    if(!fresh)assert.deepEqual(check(M,map,one,j.seat),receipt)
    const result=terminal(one.data,j.seat)
    if(result.win)assert.equal(digest(play()),digest(one))
    const report=encounter(M,{proof:{row:{config:map.config,seat:j.seat}}},one.data)
    const orders=one.orders[j.seat].filter(t=>t.stage==='command/invest')
    return {j,link,result,report,orders:orders.map(t=>t.action),repairs:one.data.repairs.length}
  })
}
export function book(){
  const g=setup(),{dir,key,plan}=g
  const rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([get(dir,'plan'),summary.key,summary.hash],[plan,key,digest(rows)])
  return {...g,rows,summary}
}
export async function run(verify=false){
  const {dir,key,plan}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    const weights=full(63).weights
    assert.equal(digest(weights),plan.weights)
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    const cache=new Map()
    const jobs=plan.inputs.flatMap(t=>{
      if(!cache.has(t.index))cache.set(t.index,data(t.index))
      const db=cache.get(t.index),map=db.maps.find(m=>m.i===t.i)
      assert.equal(map.terrain,t.terrain)
      const combat=db.load(map,null,'base').one.data.combat
      return Object.keys(options).map(name=>({key,dir,map,j:{...t,name,combat},verify:closed}))
    })
    console.log(JSON.stringify({key,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||2))
    const cv=[['batch','map','seat','name','invest','first_hit','first_kill','incoming','win','timeout','rounds','losses','hash','link']]
    for(const [n,{j,orders,report:c,result:r,link}] of rows.entries()){
      assert.deepEqual(j,jobs[n].j)
      cv.push([j.index,j.i,j.seat,j.name,orders.length,c.out?.round??'',+(c.out?.killed??false),
        c.in?.round??'',+r.win,+r.timeout,r.rounds,r.losses,r.hash,link])
    }
    const summary={key,hash:digest(rows),n:rows.length,active:rows.filter(t=>t.orders.length).length,
      repairs:rows.reduce((s,t)=>s+t.repairs,0),wins:rows.filter(t=>t.result.win).map(t=>[id(t.j),t.j.name]),
      csv:table(dir,'trials',cv,closed)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
