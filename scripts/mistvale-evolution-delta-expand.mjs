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

import {draft,plans as tested} from './mistvale-evolution-delta-draft.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-draft','delta-buy','harbor-family','bay-data','fork-play','toll-eval-control',
  'toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='delta-expand/'+revision
const id=t=>t.i+'/'+t.seat
const source='e5c51e4471ff9f33b5e4faaecdeb2c5098ec52683882db291738a19666605c15'
const arms=['surge','grove','cross','watch','solo','pickets','salvo','march','column','rampart','reserve','widen']
// Alternate four doctrines inside each pass. Change purchase, timing
// and role while skipping assignments already paid for in the first pass.
export function menu(){
  const list=[],seen=new Set()
  for(let j=0;j<12;j++)for(let k=0;k<arms.length;k++){
    const arm=arms[k],mode=['recruit','hero','refill'][(j+k)%3]
    const start=[2,3,1,4,5,2,3,1,5,4,6,2][j]
    const role=['fast','defend','ranged','support'][(k+Math.floor(j/3))%4]
    const used=tested[arm]
    const key=[arm,mode,start,mode==='refill'?'':role].join('/')
    if(used?.start===start&&(mode==='refill'||role===used.role)||seen.has(key))continue
    seen.add(key)
    list.push({arm,mode,start,role})
  }
  return list
}
export function setup(){
  const src=join(home,'release',source),p=get(src,'plan'),s=get(src,'summary'),before=get(src,'rows')
  assert.deepEqual([digest(p),s.hash,s.key],[source,digest(before),source])
  const old=join(home,'buy',p.study)
  const weights=get(old,'weights')
  assert.equal(digest(weights),get(old,'plan').weights)
  const inputs=before.filter(t=>!t.wins.length).map(({i,seat,index,players,terrain})=>({i,seat,index,players,terrain}))
  assert.equal(digest(inputs.map(id)),s.pending)
  const plan={revision,source,menu:menu(),inputs,weights:digest(weights),split:'search',
    firstPass:12,refinements:5,rule:'Complete first pass and try five further alternatives after first victory, up to the menu length.'}
  const key=digest(plan),dir=join(home,'expand',key)
  return {plan,key,dir,weights,before,src}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({dir,key,t,map,previous,verify})=>{
    const p=get(dir,'plan')
    weights??=get(dir,'weights')
    assert.deepEqual([digest(weights),revision,digest(p)],[p.weights,p.revision,key])
    let first
    const paid=[]
    for(const [n,q] of p.menu.entries()){
      if(first!==undefined&&n>=p.firstPass&&n>first+p.refinements)break
      const {arm,mode,start,role}=q
      const j={...t,arm,mode,start,role,n,...previous[arm][start]}
      const play=()=>game(M,weights,map,t.seat,(M,ctx,spec,record)=>
        draft(M,ctx,execute(arm)(M,ctx,spec,record),record,q,mode))
      const request=digest([key,map,j]),path=join(dir,'games',[t.i,t.seat,n].join('-')+'.json.gz')
      const fresh=!existsSync(path)
      if(fresh){
        assert.ok(!verify)
        const one=play(),receipt=check(M,map,one,t.seat)
        compress(path,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link,request:r}=packed(path),d=one.data
      assert.deepEqual([request,link,j.terrain,j.combat,j.prefix],
        [r,digest([r,one,receipt]),d.terrain,d.combat,digest(d.trace.slice(0,j.offset))])
      if(!fresh)assert.deepEqual(check(M,map,one,t.seat),receipt)
      const result=terminal(d,t.seat),orders=one.orders[t.seat].filter(t=>t.stage==='command/draft')
      if(!orders.length)assert.equal(d.hash,j.before)
      if(result.win){
        first??=n
        assert.equal(digest(play()),digest(one))
      }
      const purchases=orders.filter(({action:a})=>a.kind==='recruit'||a.kind==='hireHero'||a.op==='craft')
      paid.push({j,result,link,orders:orders.map(e=>e.action),purchases:purchases.map(e=>e.action.hero??e.action.type),
        repairs:d.repairs.length})
    }
    write(dir,'seat-'+t.i+'-'+t.seat,paid,verify)
    return paid
  })
}
export async function run(verify=false){
  const {dir,key,plan,weights}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    const cache=new Map()
    const jobs=plan.inputs.map(t=>{
      if(!cache.has(t.index))cache.set(t.index,data(t.index))
      const db=cache.get(t.index),map=db.maps.find(m=>m.i===t.i)
      assert.equal(map.terrain,t.terrain)
      const previous={}
      for(const arm of arms){
        const {one,link}=db.load(map,t.seat,arm),d=one.data
        assert.ok(!terminal(d,t.seat).win)
        previous[arm]={}
        for(let start=1;start<=6;start++){
          const k=d.trace.findIndex(([seat,round])=>seat===t.seat&&round>=start)
          const offset=k<0?d.trace.length:k,prefix=digest(d.trace.slice(0,offset))
          previous[arm][start]={offset,prefix,base:link,before:d.hash,combat:d.combat}
        }
      }
      return {key,dir,map,t,previous,verify:closed}
    })
    console.log(JSON.stringify({key,n:jobs.length,max:plan.menu.length}))
    const groups=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||6))
    const rows=groups.flat(),cv=[['batch','map','seat','players','attempt','original','round','role','mode','purchase','orders','changed','win','timeout','rounds','losses','hash','link']]
    for(const {j,result:r,orders,purchases,link} of rows){
      assert.deepEqual(plan.menu[j.n],{arm:j.arm,mode:j.mode,start:j.start,role:j.role})
      cv.push([j.index,j.i,j.seat,j.players,j.n+1,j.arm,j.start,j.role,j.mode,purchases.join('|'),orders.length,+(j.before!==r.hash),
        +r.win,+r.timeout,r.rounds,r.losses,r.hash,link])
    }
    const summary={key,hash:digest(rows),n:rows.length,repairs:rows.reduce((s,t)=>s+t.repairs,0),
      wins:rows.filter(t=>t.result.win).map(t=>[id(t.j),t.j.n+1,t.j.arm,t.j.mode,t.purchases]),
      csv:table(dir,'trials',cv,closed)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
