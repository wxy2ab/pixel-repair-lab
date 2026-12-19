// All arms use a single sealed dev bank. Produce candidates independently,
// without reading development command streams or scores. Publish them
// together once the two training editions and the format table are locked.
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
import {native,game,check,load,control,setup as bank,sealed} from './mistvale-evolution-bay-control.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {book} from './mistvale-evolution-bay-train.mjs'
import {frames} from './mistvale-evolution-bay-data.mjs'
import {direct,pick} from './mistvale-evolution-bay-policy.mjs'
import {execute} from './mistvale-evolution-harbor-family.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-control','bay-train','bay-data','bay-policy','harbor-family',
  'bay-complete','fork-play','campaign-stats','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='bay-dev/'+revision
export const arms={early:[54,'conditional'],format:[63,'format'],conditional:[63,'conditional']}
const labels=['base',...Object.keys(arms)]
const protocol={arms,primary:'conditional vs base; all open leader seats',replication:'early: 54 vs 63; format: no features except players',
  split:'dev',measure:'win; timeout is not a win; whole-map paired bootstrap'}
const file=(dir,i,seat)=>join(dir,'games',i+'-'+seat+'.json.gz')

export function setup(name,db=bank('open')){
  assert.ok(Object.hasOwn(arms,name))
  const [last,slot]=arms[name],train=book(last)
  const policy=train.policies[slot]
  const exclusion=new Set(db.maps.map(m=>m.terrain))
  assert.ok(train.rows.every(r=>!exclusion.has(r.terrain)))
  assert.equal(train.plan.weights,db.plan.weights)
  const plan={revision,bank:db.key,name,protocol,policy:digest(policy),train:train.key,weights:db.plan.weights}
  const key=digest(plan),dir=join(home,'dev',key)
  return {key,plan,dir,policy,db}
}
function read(dir,key,map,seat){
  const g=packed(file(dir,map.i,seat))
  assert.equal(g.request,digest([key,map,seat]))
  assert.equal(g.link,digest([g.request,g.one,g.receipt]))
  return g
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights,policy
  await batch(url,tag,null,({dir,key,map,seat,verify})=>{
    if(!policy){
      const plan=get(dir,'plan')
      policy=get(dir,'policy');weights=get(dir,'weights')
      assert.deepEqual([digest(plan),digest(policy),digest(weights),plan.revision],[key,plan.policy,plan.weights,revision])
    }
    const driver=(M,ctx,spec,record)=>direct(M,ctx,spec,record,policy,control(M,ctx,spec),execute)
    const request=digest([key,map,seat]),path=file(dir,map.i,seat)
    if(!existsSync(path)){
      assert.ok(!verify)
      const one=game(M,weights,map,seat,driver),receipt=check(M,map,one,seat)
      compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {link,one,receipt}=read(dir,key,map,seat)
    if(verify)assert.deepEqual(check(M,map,one,seat),receipt)
    // Check the delayed adapter against the original controller started on
    // round one. The arm was chosen from a common verified prefix.
    const selection=one.observations.filter(t=>t.value.stage==='bay')
    assert.ok(selection.length<=1)
    const arm=selection[0]?.value.arm??'base'
    if(arm!=='base'&&(verify||policy.round===4)){
      const reference=game(M,weights,map,seat,execute(arm))
      assert.equal(one.data.hash,reference.data.hash,'Cold start drift '+map.i+'/'+seat+'/'+arm)
      assert.deepEqual(one.data.result,reference.data.result)
    }
    return {i:map.i,seat,link}
  })
}
export async function run(name,verify=false){
  const {dir,plan,key,policy,db}=setup(name)
  const closed=verify||existsSync(join(dir,'receipt.json')),release=closed?()=>{}:lock(dir)
  try{
    for(const [k,v] of Object.entries({plan,weights:db.weights,policy}))write(dir,k,v,closed)
    const jobs=db.maps.flatMap(map=>map.seats.map(seat=>({dir,key,map,seat,verify:closed})))
    console.log(JSON.stringify({name,key,n:jobs.length}))
    const entries=await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||3))
    const receipt={key,n:entries.length,hash:digest(entries)}
    write(dir,'entries',entries,closed)
    write(dir,'receipt',receipt,closed)
    console.log(JSON.stringify(receipt))
  }finally{release()}
}
export function compare(verify=false){
  const db=bank('open'),stamp=sealed(db).seal
  const experts=Object.keys(arms).map(name=>{
    const a=setup(name,db)
    assert.deepEqual(a.plan,get(a.dir,'plan'))
    const entries=get(a.dir,'entries'),r=get(a.dir,'receipt')
    assert.deepEqual(r,{key:a.key,n:db.tasks.length,hash:digest(entries)})
    assert.equal(entries.length,db.tasks.length)
    return {...a,entries,r,name}
  })
  const plan={revision,protocol,stamp,experts:experts.map(t=>t.r)}
  const key=digest(plan),dir=join(home,'benchmark',key),rows=[]
  const M=native()
  installKnownForts(M)
  for(const map of db.maps){
    const base=load(db,map),f=frames(M,map,base.game)
    const b=base.game.data
    for(const seat of map.seats){
      const {i,index,players}=map
      const results={base:terminal(b,seat)},selected={},links={base:base.link},repairs={}
      for(const {name,dir,key,policy,entries} of experts){
        const g=read(dir,key,map,seat)
        assert.deepEqual(entries[rows.length],{i:map.i,seat,link:g.link})
        const a=g.one.data
        assert.equal(a.combat,b.combat)
        assert.equal(a.terrain,b.terrain)
        const events=g.one.observations.filter(t=>t.value.stage==='bay')
        const point=f[seat][policy.round]
        if(!point?.x){
          assert.equal(events.length,0)
          assert.equal(a.hash,b.hash)
          selected[name]='base'
        }else{
          const arm=pick(policy.model,point.x)
          assert.deepEqual(events,[{offset:point.offset,value:{stage:'bay',round:policy.round,arm}}])
          assert.equal(digest(a.trace.slice(0,point.offset)),point.hash)
          if(arm==='base')assert.equal(a.hash,b.hash)
          selected[name]=arm
        }
        results[name]=terminal(a,seat)
        repairs[name]=a.repairs.filter(t=>t.seat===seat).length
        links[name]=g.link
      }
      for(const a of Object.keys(selected))for(const b of Object.keys(selected))
        if(selected[a]===selected[b])assert.equal(results[a].hash,results[b].hash)
      rows.push({index,i,players,seat,selected,results,links,repairs})
    }
  }
  assert.equal(rows.length,216)
  const choices=Object.fromEntries(Object.keys(arms).map(k=>[k,Object.fromEntries(
    [...Map.groupBy(rows,t=>t.selected[k])].map(([arm,g])=>[arm,{n:g.length,
      original:g.filter(t=>t.results.base.win).length,wins:g.filter(t=>t.results[k].win).length}]))]))
  const summary={key,hash:digest(rows),choices,repairs:rows.reduce((s,t)=>s+Object.values(t.repairs).reduce((v,a)=>v+a,0),0),
    ...report(rows,labels)}
  const csv=[['batch','map','seat','players',...labels.flatMap(k=>[k,k+'_win',k+'_timeout',k+'_rounds',k+'_losses',k+'_hash'])]]
  for(const t of rows)csv.push([t.index,t.i,t.seat,t.players,...labels.flatMap(k=>{
    const r=t.results[k]
    return [t.selected[k]??'base',+r.win,+r.timeout,r.rounds,r.losses,r.hash]
  })])
  summary.csv=table(dir,'paired',csv,verify)
  for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,arms:summary.all.arms,primary:summary.all.pairs.conditionalVsBase,repairs:summary.repairs}))
}
if(import.meta.main&&isMainThread){
  const name=process.argv[2],verify=process.argv.includes('--verify')
  if(name==='compare')compare(verify)
  else await run(name,verify)
}
