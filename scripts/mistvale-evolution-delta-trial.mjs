// All candidates play every seat. Do not read any dev score to tune the
// branch selection, the fit or the test. Freeze each edition before play.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {setTimeout as wait} from 'node:timers/promises'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check,load,control,setup as bank,sealed} from './mistvale-evolution-delta-control.mjs'
import {home,inspect,where} from './mistvale-evolution-delta-games.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'
import {makeSelect} from './mistvale-evolution-delta-select.mjs'
import {inputs,book} from './mistvale-evolution-delta-train.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-control','delta-train','delta-games','delta-select','delta-policy','delta-fit',
  'fork-play','campaign-stats','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='delta-dev/'+revision
export const editions={early:[54,'dynamic'],fixed:[63,'fixed'],dynamic:[63,'dynamic']}
const labels=['base',...Object.keys(editions)]
const protocol={editions,split:'dev',primary:'dynamic vs base, all 216 seats, timeout counts as non-win',
  secondary:'dynamic vs fixed isolates R5 redecision. early vs dynamic compares 12 and 21 training batches.',
  opponents:'truce(base), full rotation, open leaders; 10k bootstrap draws of maps stratified by player count'}
const file=(dir,i,seat)=>join(dir,'games',i+'-'+seat+'.json.gz')
export function setup(name,db=bank('open')){
  assert.ok(Object.hasOwn(editions,name))
  const [last,slot]=editions[name],train=book(last),model=train.models[slot]
  const exclusion=new Set(db.maps.map(m=>m.terrain))
  assert.ok(train.rows.every(r=>!exclusion.has(r.terrain)))
  assert.equal(train.plan.weights,db.plan.weights)
  const plan={revision,bank:db.key,name,protocol,model:digest(model),train:train.key,weights:db.plan.weights}
  const key=digest(plan),dir=join(home,'dev',key)
  return {key,plan,dir,model,db}
}
export function read(dir,key,map,seat){
  const g=packed(file(dir,map.i,seat))
  assert.equal(g.request,digest([key,map,seat]))
  assert.equal(g.link,digest([g.request,g.one,g.receipt]))
  return g
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights,model
  await batch(url,tag,null,({dir,key,map,seat,verify})=>{
    if(!model){
      const plan=get(dir,'plan')
      model=get(dir,'model');weights=get(dir,'weights')
      assert.deepEqual([digest(plan),digest(model),digest(weights),plan.revision],[key,plan.model,plan.weights,revision])
    }
    const play=()=>game(M,weights,map,seat,(M,ctx,spec,record)=>
      policy(M,ctx,control(M,ctx,spec),record,makeSelect(model)))
    const request=digest([key,map,seat]),path=file(dir,map.i,seat)
    const fresh=!existsSync(path)
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,seat)
      compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {link,one,receipt}=read(dir,key,map,seat)
    if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
    if(verify)assert.equal(digest(play()),digest(one))
    return {i:map.i,seat,link}
  })
}
export async function run(name,verify=false,db=bank('open')){
  const {dir,plan,key,model}=setup(name,db)
  const closed=verify||existsSync(join(dir,'receipt.json')),release=closed?()=>{}:lock(dir)
  try{
    for(const [k,v] of Object.entries({plan,weights:db.weights,model}))write(dir,k,v,closed)
    const jobs=db.maps.flatMap(map=>map.seats.map(seat=>({dir,key,map,seat,verify:closed})))
    console.log(JSON.stringify({name,key,n:jobs.length}))
    const entries=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||3))
    const receipt={key,n:entries.length,hash:digest(entries)}
    write(dir,'entries',entries,closed)
    write(dir,'receipt',receipt,closed)
    console.log(JSON.stringify(receipt))
  }finally{release()}
}
export function compare(verify=false,db=bank('open')){
  const stamp=sealed(db).seal
  const experts=Object.keys(editions).map(name=>{
    const a=setup(name,db)
    assert.deepEqual(a.plan,get(a.dir,'plan'))
    const entries=get(a.dir,'entries'),r=get(a.dir,'receipt')
    assert.deepEqual(r,{key:a.key,n:db.tasks.length,hash:digest(entries)})
    return {...a,entries,r,name}
  })
  const plan={revision,protocol,stamp,experts:experts.map(t=>t.r)}
  const key=digest(plan),dir=join(home,'benchmark',key),rows=[]
  for(const map of db.maps){
    const base=load(db,map),b=base.game.data
    for(const seat of map.seats){
      const {i,index,players}=map,results={base:terminal(b,seat)},links={base:base.link}
      const first={},selected={},repairs={},points={}
      const start=b.trace.findIndex(([s,r])=>s===seat&&r>=4)
      for(const {name,dir,key,model,entries} of experts){
        const g=read(dir,key,map,seat)
        assert.deepEqual(entries[rows.length],{i,seat,link:g.link})
        const a=g.one.data
        assert.deepEqual([a.combat,a.terrain],[b.combat,b.terrain])
        if(start<0)assert.equal(a.hash,b.hash)
        else assert.equal(digest(a.trace.slice(0,start)),digest(b.trace.slice(0,start)))
        const {plans,repairs:n}=inspect(g.one,seat),decide=makeSelect(model)
        for(const e of plans)assert.equal(decide(e.x),e.name)
        first[name]=plans[0]?.name??'base'
        selected[name]=plans.at(-1)?.name??'base'
        if(first[name]==='base')assert.equal(a.hash,b.hash)
        points[name]=plans.slice(0,2).map(t=>[t.prefix,t.x])
        results[name]=terminal(a,seat)
        repairs[name]=n
        links[name]=g.link
      }
      assert.deepEqual(points.fixed,points.dynamic)
      assert.deepEqual(points.fixed[0],points.early[0])
      assert.equal(first.dynamic,selected.fixed)
      for(const a of Object.keys(selected))for(const b of Object.keys(selected))
        if(selected[a]===selected[b])assert.equal(results[a].hash,results[b].hash)
      rows.push({index,i,players,seat,first,selected,results,links,repairs})
    }
  }
  assert.equal(rows.length,216)
  const summary={key,hash:digest(rows),
    revisions:rows.filter(t=>t.first.dynamic!==t.selected.dynamic).length,
    interventions:rows.filter(t=>t.selected.dynamic!=='base').length,
    repairs:rows.reduce((s,t)=>s+Object.values(t.repairs).reduce((v,a)=>v+a,0),0),...report(rows,labels)}
  const cv=[['batch','map','seat','players',...labels.flatMap(k=>[k+'_first',k+'_final',k+'_win',k+'_timeout',k+'_rounds',k+'_losses',k+'_hash'])]]
  for(const t of rows)cv.push([t.index,t.i,t.seat,t.players,...labels.flatMap(k=>{
    const r=t.results[k]
    return [t.first[k]??'base',t.selected[k]??'base',+r.win,+r.timeout,r.rounds,r.losses,r.hash]
  })])
  summary.csv=table(dir,'paired',cv,verify)
  for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,arms:summary.all.arms,primary:summary.all.pairs.dynamicVsBase,
    revisions:summary.revisions,repairs:summary.repairs}))
  return {key,dir,rows,summary}
}
export async function follow(pid){
  assert.ok(Number.isSafeInteger(pid)&&pid>0)
  const db=bank('open')
  for(const name of Object.keys(editions)){
    const [index]=editions[name]
    const until=async file=>{
      while(!existsSync(file)){process.kill(pid,0);await wait(11000)}
    }
    await until(join(where(index).dir,'summary.json'))
    await until(join(inputs(index).dir,'summary.json'))
    await run(name,false,db)
  }
  compare(false,db)
}
if(import.meta.main&&isMainThread){
  const name=process.argv[2],verify=process.argv.includes('--verify')
  if(name==='compare')compare(verify)
  else if(name==='--follow')await follow(Number(process.argv[3]))
  else await run(name,verify)
}
