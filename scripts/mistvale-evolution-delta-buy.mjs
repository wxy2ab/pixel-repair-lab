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

import {data} from './mistvale-evolution-bay-data.mjs'
import {home} from './mistvale-evolution-delta-games.mjs'
import {execute} from './mistvale-evolution-harbor-family.mjs'
import {plans,modes,draft} from './mistvale-evolution-delta-draft.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-draft','harbor-family','bay-data','fork-play','toll-eval-control',
  'toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='delta-buy/'+revision
const id=t=>t.i+'/'+t.seat
const source='5dd1e6a31eec7ea1c197b28d9f1cf6c8aef0281e8a8d41dfc5bc615b04a25e5e'
export function setup(){
  const src=join(home,'latest',source),p=get(src,'plan'),s=get(src,'summary'),before=get(src,'rows')
  assert.deepEqual([digest(p),s.hash,s.key],[source,digest(before),source])
  const loop=get(join(home,'loop',p.loop),'plan')
  assert.equal(digest(loop),p.loop)
  const weights=get(join(home,'repeat',loop.repeat),'weights')
  assert.equal(digest(weights),loop.weights)
  const inputs=before.filter(t=>!t.wins.length).map(({i,seat,index,players,terrain})=>({i,seat,index,players,terrain}))
  assert.equal(digest(inputs.map(id)),s.pending)
  const plan={revision,source,plans,modes,inputs,weights:loop.weights,split:'search'}
  const key=digest(plan),dir=join(home,'buy',key)
  return {plan,key,dir,weights,before,src}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({dir,key,j,map,verify})=>{
    if(!weights){
      const p=get(dir,'plan')
      weights=get(dir,'weights')
      assert.deepEqual([digest(weights),revision,digest(p)],[p.weights,p.revision,key])
    }
    const play=()=>game(M,weights,map,j.seat,(M,ctx,spec,record)=>
      draft(M,ctx,execute(j.arm)(M,ctx,spec,record),record,plans[j.arm],j.mode))
    const request=digest([key,map,j]),path=join(dir,'games',[j.i,j.seat,j.arm,j.mode].join('-')+'.json.gz')
    const fresh=!existsSync(path)
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,j.seat)
      compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,receipt,link,request:r}=packed(path),d=one.data
    assert.deepEqual([request,link,j.terrain,j.combat,j.prefix],
      [r,digest([r,one,receipt]),d.terrain,d.combat,digest(d.trace.slice(0,j.offset))])
    if(!fresh)assert.deepEqual(check(M,map,one,j.seat),receipt)
    const result=terminal(d,j.seat),orders=one.orders[j.seat].filter(t=>t.stage==='command/draft')
    if(!orders.length)assert.equal(d.hash,j.before)
    if(result.win)assert.equal(digest(play()),digest(one))
    const purchases=orders.filter(({action:a})=>a.kind==='recruit'||a.kind==='hireHero'||a.op==='craft')
    return {j,result,link,orders:orders.map(e=>e.action),purchases:purchases.map(e=>e.action.hero??e.action.type),
      repairs:d.repairs.length}
  })
}
export async function run(verify=false){
  const {dir,key,plan,weights}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    const cache=new Map()
    const jobs=plan.inputs.flatMap(t=>{
      if(!cache.has(t.index))cache.set(t.index,data(t.index))
      const db=cache.get(t.index),map=db.maps.find(m=>m.i===t.i)
      assert.equal(map.terrain,t.terrain)
      return Object.entries(plans).flatMap(([arm,q])=>{
        const {one,link}=db.load(map,t.seat,arm),d=one.data
        assert.ok(!terminal(d,t.seat).win)
        const k=d.trace.findIndex(([seat,round])=>seat===t.seat&&round>=q.start),offset=k<0?d.trace.length:k
        const prefix=digest(d.trace.slice(0,offset))
        return modes.map(mode=>({key,dir,map,verify:closed,
          j:{...t,arm,mode,offset,prefix,base:link,before:d.hash,combat:d.combat}}))
      })
    })
    console.log(JSON.stringify({key,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||5))
    const cv=[['batch','map','seat','players','original','round','mode','purchase','orders','changed','win','timeout','rounds','losses','hash','link']]
    for(const [k,{j,result:r,orders,purchases,link}] of rows.entries()){
      assert.deepEqual(j,jobs[k].j)
      cv.push([j.index,j.i,j.seat,j.players,j.arm,plans[j.arm].start,j.mode,purchases.join('|'),orders.length,+(j.before!==r.hash),
        +r.win,+r.timeout,r.rounds,r.losses,r.hash,link])
    }
    const stats=Object.fromEntries(modes.map(m=>{
      const rs=rows.filter(t=>t.j.mode===m)
      return [m,{n:rs.length,actions:rs.filter(t=>t.orders.length).length,paid:rs.filter(t=>t.purchases.length).length,
        changed:rs.filter(t=>t.j.before!==t.result.hash).length,wins:rs.filter(t=>t.result.win).map(t=>[id(t.j),t.j.arm])}]
    }))
    const summary={key,hash:digest(rows),n:rows.length,stats,repairs:rows.reduce((s,t)=>s+t.repairs,0),csv:table(dir,'trials',cv,closed)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
