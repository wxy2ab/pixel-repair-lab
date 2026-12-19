// Test the three defensive implementations on all new open-market
// development seats. The winner chosen on search is fixed by player count.
// Trial production does not read the validation results.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,id} from './mistvale-evolution-harbor-games.mjs'
import {setup as development} from './mistvale-evolution-harbor-validation.mjs'
import {setup as training,families,execute} from './mistvale-evolution-harbor-family.mjs'
import {select} from './mistvale-evolution-harbor-rerank.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['harbor-validation','harbor-family','harbor-rerank','toll-eval-control',
  'campaign-stats','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='harbor-replicate/'+revision
const arms=families.shelter
export function setup(){
  const dev=development(),train=training(),rows=get(train.dir,'rows'),s=get(train.dir,'summary')
  assert.deepEqual([s.key,s.hash,train.plan.domain],[train.key,digest(rows),dev.plan.domain])
  const choices=Object.fromEntries([2,3,4].map(n=>[n,select({shelter:arms},rows,n,52).shelter]))
  const maps=dev.maps.filter(t=>!t.config.townLimits?.actions)
  assert.equal(maps.length,72)
  const plan={revision,control:dev.key,domain:dev.plan.domain,weights:dev.plan.weights,
    family:train.key,history:s.hash,maps,arms,choices,split:'dev',selection:'43–51 by players; wins less timeouts'}
  const key=digest(plan),dir=join(home,'replicate',key)
  return {key,plan,dir,dev}
}
function read(file,request){
  const g=packed(file)
  assert.equal(g.request,request)
  assert.equal(g.link,digest([request,g.one,g.receipt]))
  return g
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({dir,key,map,seat,arm,verify})=>{
    if(!weights){
      weights=get(dir,'weights')
      const plan=get(dir,'plan')
      assert.deepEqual([key,plan.weights],[digest(plan),digest(weights)])
    }
    const file=join(dir,arm,map.i+'-'+seat+'.json.gz'),request=digest([key,map,seat,arm])
    if(!existsSync(file)){
      assert.ok(!verify)
      const one=game(M,weights,map,seat,execute(arm)),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=read(file,request)
    if(verify)assert.deepEqual(check(M,map,one,seat),receipt)
    const d=one.data
    return {i:map.i,seat,arm,link,result:terminal(d,seat),combat:d.combat,
      repairs:d.repairs.filter(t=>t.seat===seat).length}
  })
}
export function analyze(rows){
  const scores=report(rows,['base',...arms,'chosen'])
  function stats(group){
    const n=f=>group.filter(f).length
    const freq=[0,1,2,3].map(j=>n(t=>arms.filter(k=>t.results[k].win).length===j))
    const wins=Object.fromEntries(['base',...arms,'chosen'].map(a=>[a,n(t=>t.results[a].win)]))
    return {n:group.length,wins,freq,distinct:n(t=>new Set(arms.map(k=>t.results[k].hash)).size===3),
      union:group.length-freq[0],rescued:n(t=>!t.results.base.win&&arms.some(a=>t.results[a].win))}
  }
  return {scores,all:stats(rows),players:Object.fromEntries([...Map.groupBy(rows,t=>t.players)].map(([k,g])=>[k,stats(g)])),
    byBatch:Object.fromEntries([...Map.groupBy(rows,t=>t.index)].map(([k,g])=>[k,stats(g)]))}
}
export function compare(db,parts,verify=false){
  const {dir,key,plan,dev}=db
  assert.deepEqual(get(dev.dir,'plan'),dev.plan)
  const alts=Map.groupBy(parts,id),rows=[]
  for(const map of plan.maps){
    const {i,index,seats,config}=map,players=config.sides
    const base=read(join(dev.dir,'games',i+'-all.json.gz'),digest([dev.key,map,null]))
    for(const seat of seats){
      const group=alts.get(i+'/'+seat)
      assert.deepEqual(group.map(t=>t.arm),arms)
      const results={base:terminal(base.one.data,seat)},links={base:base.link}
      for(const t of group){
        assert.equal(t.combat,base.one.data.combat)
        results[t.arm]=t.result
        links[t.arm]=t.link
      }
      const choice=plan.choices[players]
      results.chosen=results[choice]
      rows.push({i,index,players,seat,choice,results,links})
    }
  }
  assert.equal(rows.length,216)
  const summary={key,hash:digest(rows),trials:digest(parts),
    repairs:parts.reduce((s,t)=>s+t.repairs,0),...analyze(rows)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,all:summary.all,players:summary.players,repairs:summary.repairs}))
}
export async function run(verify=false,finish=false){
  const db=setup(),{dir,key,plan,dev}=db
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',dev.weights,closed)
    const jobs=plan.maps.flatMap(map=>map.seats.flatMap(seat=>arms.map(arm=>({key,map,seat,arm,dir,verify:closed}))))
    console.log(JSON.stringify({key,choices:plan.choices,n:jobs.length}))
    const parts=finish&&!closed?get(dir,'parts'):
      await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||3))
    if(finish&&!closed)for(const [i,j] of jobs.entries()){
      const {map,seat,arm}=j
      const t=read(join(dir,arm,map.i+'-'+seat+'.json.gz'),digest([key,map,seat,arm]))
      assert.deepEqual([t.link,t.one.data.combat,terminal(t.one.data,seat)],[parts[i].link,parts[i].combat,parts[i].result])
    }
    write(dir,'parts',parts,closed)
    if(!closed&&!plan.maps.every(m=>existsSync(join(dev.dir,'games',m.i+'-all.json.gz')))){
      console.log('Waiting for control production. Resume with --finish.')
      return
    }
    compare(db,parts,closed)
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),process.argv.includes('--finish'))
