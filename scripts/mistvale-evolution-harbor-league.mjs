// Training only. One self-play trajectory per map, one complete replacement
// game per physical seat and treatment. Holes in a rotation are errors.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {native,game,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,id,choices} from './mistvale-evolution-harbor-games.mjs'
import {choices as budget} from './mistvale-evolution-harbor-bank.mjs'
import {choices as defense} from './mistvale-evolution-harbor-defend.mjs'
import {design} from './mistvale-evolution-harbor-river-games.mjs'
import {option} from './mistvale-evolution-harbor-retry.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {window} from './mistvale-evolution-harbor-window.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...sources('mistvale-evolution-harbor-window.mjs'),
  ...['harbor-games','harbor-defend','harbor-bank','harbor-retry','harbor-river-games','harbor-contact',
    'toll-eval-control','campaign-stats','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='harbor-league/'+revision
export const menu={surge:{kind:'assault',...choices.surge},salvo:{kind:'save',...budget.salvo},
  rampart:{kind:'defense',...defense.rampart},watch:{early:false},march:{early:true}}
export const names=['base',...Object.keys(menu)]
export function player(name){
  const q=menu[name]
  assert.ok(q)
  return (M,ctx,spec,record)=>q.kind?option(M,ctx,spec.intent,q,record):window(M,ctx,spec,record,q.early)
}
export function setup(start=43,count=9){
  assert.ok(start>=43&&count>=1&&count<=20)
  const db=Array.from({length:count},(_,i)=>design(start+i))
  const weights=db[0].weights,domain=db[0].plan.domain
  const maps=db.flatMap(({plan})=>{
    assert.equal(domain,plan.domain)
    assert.equal(plan.weights,digest(weights))
    assert.equal(plan.split,'search')
    return plan.maps.filter(t=>!t.config.townLimits?.actions).map(m=>({...m,index:plan.index}))
  })
  assert.equal(new Set(maps.map(t=>t.terrain)).size,count*6)
  const jobs=maps.flatMap(m=>[{map:m,arm:'base',seat:null},
    ...m.config.races.flatMap((_,seat)=>Object.keys(menu).map(arm=>({map:m,seat,arm})))])
  const plan={revision,start,count,parents:db.map(b=>b.key),domain,menu,maps,weights:digest(weights),jobs:digest(jobs)}
  const key=digest(plan),dir=join(home,'league',key)
  return {plan,key,dir,jobs,weights}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({job,dir,key,verify})=>{
    const {map,seat,arm}=job,{i,index,config}=map
    weights??=get(dir,'weights')
    const file=join(dir,arm,i+'-'+(seat??'all')+'.json.gz')
    const request=digest([key,job,digest(weights)])
    const run=()=>game(M,weights,map,seat,arm==='base'?null:player(arm))
    if(!existsSync(file)){
      assert.ok(!verify)
      const one=run(),receipt=check(M,map,one,seat)
      compress(file,{one,receipt,request,link:digest([request,one,receipt])})
    }
    const a=packed(file),{one,receipt,link}=a
    assert.equal(request,a.request)
    assert.equal(link,digest([request,one,receipt]))
    if(verify)assert.deepEqual(check(M,map,one,seat),receipt)
    return (seat===null?config.races.map((_,j)=>j):[seat]).map(k=>{
      const score=terminal(one.data,k),repairs=one.data.repairs.filter(t=>t.seat===k).length
      const contact=encounter(M,{proof:{row:{config,seat:k}}},one.data)
      const windows=one.observations.filter(t=>t.value.stage==='window').map(t=>t.value)
      return {i,index,seat:k,players:config.sides,fog:config.fog!=='off',arm,score,contact,windows,
        link,repairs,combat:one.data.combat}
    })
  })
}
export function combine(results){
  return [...Map.groupBy(results,id).values()].map(items=>{
    assert.deepEqual(items.map(t=>t.arm),names)
    assert.equal(new Set(items.map(t=>t.combat)).size,1)
    const {i,index,players,seat,fog}=items[0]
    const by=f=>Object.fromEntries(items.map(t=>[t.arm,f(t)]))
    return {i,index,players,seat,fog,results:by(t=>t.score),contact:by(t=>t.contact),links:by(t=>t.link),
      windows:by(t=>t.windows),repairs:by(t=>t.repairs)}
  })
}
export async function run(start,count,verify=false){
  const {dir,key,plan,jobs,weights}=setup(start,count)
  const closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    console.log(JSON.stringify({key,domain:plan.domain,n:jobs.length}))
    const scores=await batch(url,tag,jobs.map(job=>({job,dir,key,verify:closed})),null,Number(process.env.HARBOR_WORKERS||3))
    const rows=combine(scores.flat())
    const summary={key,hash:digest(rows),play:report(rows,names),repairs:scores.flat().reduce((n,t)=>n+t.repairs,0)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,repairs:summary.repairs,arms:summary.play.all.arms}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(+process.argv[2]||43,+process.argv[3]||9,process.argv.includes('--verify'))
