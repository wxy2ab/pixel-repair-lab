// Keep the balanced six trials frozen. Supplemental branches repair identical
// outcomes and revisit every seat still missing from the merged win archive.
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
import {panel,where} from './mistvale-evolution-delta-games.mjs'
import {home} from './mistvale-evolution-delta-games.mjs'
import {invest} from './mistvale-evolution-delta-equip.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-hard-index','delta-games','delta-policy','delta-cover','delta-equip',
  'toll-eval-control','harbor-contact','bay-data','fork-play','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='delta-repeat/'+revision
export const file=(dir,j)=>join(dir,'games',[j.i,j.seat,j.name].join('-')+'.json.gz')
const id=t=>t.i+'/'+t.seat

const origin='9633977a995930132c002717b61d50ec6b9357c72ec9a2c012b103aad4758ea5'
export const options={
  twin:{arm:'pair',start:3,aim:true},
  reload:{arm:'spear',start:4,horn:true},
  focus:{arm:'funded',start:2,aim:true},
  support:{arm:'veil',start:3,guard:true,medic:true},
  plate:{arm:'ward',start:2,armor:true},
  castle:{arm:'bulwark',start:3,guard:true}
}
export const groups={
  raid:{initial:['spear','pair','funded'],next:['twin','reload','focus']},
  guard:{initial:['bulwark','veil','ward'],next:['support','plate','castle']}
}
export function setup(){
  const d=join(home,'archive',origin),summary=get(d,'summary')
  const plan0=get(d,'plan'),rows=get(d,'rows'),pending=get(d,'pending')
  assert.deepEqual([origin,summary.hash,summary.pending],[digest(plan0),digest(rows),digest(pending)])
  const batches=Array.from({length:21},(_,k)=>panel(k+43))
  assert.deepEqual(batches.map(t=>t.summary.hash),plan0.batches)
  const inputs=[]
  for(const t of batches.flatMap(t=>t.rows)){
    for(const [family,g] of Object.entries(groups)){
      const hashes=[...new Set(g.initial.map(a=>t.results[a].hash))]
      const missing=pending.includes(id(t))
      if(missing||hashes.length<3){
        const {index,i,seat,terrain,players}=t
        inputs.push({index,i,seat,terrain,players,family,hashes,missing})
      }
    }
  }
  const plan={revision,inputs,groups,options,origin,weights:where(43).plan.weights,split:'search'}
  const key=digest(plan),dir=join(home,'repeat',key)
  return {dir,key,plan,rows,pending}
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

export const distinct=(t,replies)=>new Set([...t.hashes,...replies.filter(a=>id(t)===id(a.j)&&t.family===a.j.family).map(a=>a.result.hash)]).size
export async function run(verify=false){
  const {dir,key,plan}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    const weights=full(63).weights
    assert.equal(digest(weights),plan.weights)
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    const maps=new Map(),cache=new Map(),rows=[]
    for(const t of plan.inputs){
      if(maps.has(t.i))continue
      if(!cache.has(t.index))cache.set(t.index,data(t.index))
      const db=cache.get(t.index),map=db.maps.find(m=>m.i===t.i)
      assert.equal(map.terrain,t.terrain)
      const combat=db.load(map,null,'base').one.data.combat
      maps.set(t.i,{map,combat})
    }
    for(let k=0;k<3;k++){
      const jobs=plan.inputs.flatMap(t=>{
        if(k&&!t.missing&&distinct(t,rows)>=3)return []
        const {map,combat}=maps.get(t.i)
        const name=groups[t.family].next[k]
        return [{key,dir,map,j:{...t,name,combat},verify:closed}]
      })
      console.log(JSON.stringify({key,k,n:jobs.length}))
      if(!jobs.length)break
      const result=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||4))
      for(const [n,r] of result.entries())assert.deepEqual(r.j,jobs[n].j)
      rows.push(...result)
    }
    const cv=[['batch','map','seat','family','arm','attempted_before','unsolved','interventions','win','timeout','rounds','losses','hash','link']]
    for(const {j,orders,result:r,link} of rows)cv.push([j.index,j.i,j.seat,j.family,j.name,j.hashes.length,+j.missing,orders.length,+r.win,+r.timeout,r.rounds,r.losses,r.hash,link])
    const summary={key,hash:digest(rows),n:rows.length,active:rows.filter(t=>t.orders.length).length,
      short:plan.inputs.filter(t=>distinct(t,rows)<3).map(t=>[id(t),t.family]),
      repairs:rows.reduce((s,t)=>s+t.repairs,0),wins:rows.filter(t=>t.result.win&&t.j.missing).map(t=>[id(t.j),t.j.name]),
      csv:table(dir,'trials',cv,closed)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
