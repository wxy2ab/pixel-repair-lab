// Complete the same-seat panel before fitting a real-time selector.
// Previously attempted rows were selected using the outcome of the anchor.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home as harbor,id} from './mistvale-evolution-harbor-games.mjs'
import {families,execute,variants} from './mistvale-evolution-harbor-family.mjs'
import {design} from './mistvale-evolution-harbor-river-games.mjs'

export const home=join(root,'training/mistvale/evolution/bay')
export const names=Object.values(families).flat()
export const first='e22d6cd679c3123fcf0c5d63c1282198ef4b6b7adf7ad5c96cd2a25941d6322e',second='0488d2a51f88e351a59a81335f8d0bff4bfdcd5b4b89a793ed1bfb58198c1126',rolling='9dfe68a332953fdee15e87c19f5ae643f0aeb8556517ff2330e1317b3b8b98bc'
const url=new URL(import.meta.url)
const revision=version([url.href,...['harbor-family','harbor-second','harbor-rolling','harbor-river-games',
 'harbor-league','toll-eval-control','harbor-window','harbor-front','harbor-retry','harbor-budget',
 'harbor-shield','harbor-clear','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-complete/'+revision
function read(file,request){
  const v=packed(file)
  assert.equal(v.request,request)
  assert.equal(v.link,digest([request,v.one,v.receipt]))
  return v
}
export function setup(index){
  assert.ok(Number.isInteger(index)&&index>=52&&index<=512)
  const source=index<58?join(harbor,'second',second):join(harbor,'rolling',rolling,'batch-'+index)
  const p=get(source,'plan'),s=get(source,'summary'),all=get(source,'rows'),key0=digest(p)
  const g=design(index)
  assert.equal(s.hash,digest(all))
  assert.deepEqual([s.key,p.domain,p.weights],[index<58?second:rolling,g.plan.domain,digest(g.weights)])
  if(index<58){
    assert.deepEqual([key0,p.key,p.variants,p.inputs[index-52]],[second,first,variants,g.key])
  }else{
    assert.equal(digest(get(join(harbor,'rolling',rolling),'plan')),rolling)
    assert.deepEqual([p.key,p.source,p.index,p.boards],[rolling,second,index,g.key])
  }
  const maps=g.plan.maps.filter(m=>!m.config.townLimits?.actions).map(m=>({...m,index}))
  assert.deepEqual(maps,p.maps.filter(m=>m.index===index))
  const rows=all.filter(t=>t.index===index)
  assert.deepEqual(rows.map(id),maps.flatMap(m=>m.config.races.map((_,seat)=>id({i:m.i,seat}))))
  const plan={revision,index,split:'search',domain:g.plan.domain,weights:p.weights,source:key0,
    rows:digest(rows),maps,names,families,variants}
  const key=digest(plan),dir=join(home,'complete','batch-'+index,key)
  return {dir,key,plan,source,weights:g.weights,rows}
}
export function original(db,map,seat=null,arm='base'){
  const req=digest([db.plan.source,map,seat,arm])
  return read(join(db.source,'games',map.i+'-'+(seat??'all')+'-'+arm+'.json.gz'),req)
}
const file=(dir,m,seat,arm)=>join(dir,'games',m.i+'-'+seat+'-'+arm+'.json.gz')
export function loadGame(db,map,seat,arm){
  if(arm==='base')return original(db,map)
  const parent=db.rows.find(t=>t.i===map.i&&t.seat===seat)
  if(Object.hasOwn(parent.results,arm))return original(db,map,seat,arm)
  return read(file(db.dir,map,seat,arm),digest([db.key,map,seat,arm]))
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const cache=new Map()
  await batch(url,tag,null,({key,dir,seat,map,arm,verify})=>{
    if(!cache.has(key)){
      const plan=get(dir,'plan'),w=get(dir,'weights')
      assert.deepEqual([digest(plan),digest(w)],[key,plan.weights])
      cache.set(key,w)
    }
    const path=file(dir,map,seat,arm),request=digest([key,map,seat,arm])
    if(!existsSync(path)){
      assert.ok(!verify)
      const one=game(M,cache.get(key),map,seat,execute(arm))
      const receipt=check(M,map,one,seat)
      compress(path,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,receipt,link}=read(path,request)
    if(verify)assert.deepEqual(check(M,map,one,seat),receipt)
    const x=one.data
    return {i:map.i,seat,arm,link,combat:x.combat,result:terminal(x,seat),
      repairs:x.repairs.filter(t=>t.seat===seat).length}
  })
}
export function combine(t,parts,combat){
  const {i,index,seat,players,fog}=t
  const links={...t.links},results={...t.results},repairs={...t.repairs}
  for(const p of parts){
    assert.equal(id(p),id(t))
    assert.equal(p.combat,combat)
    assert.ok(!Object.hasOwn(results,p.arm))
    links[p.arm]=p.link;results[p.arm]=p.result;repairs[p.arm]=p.repairs
  }
  assert.deepEqual(Object.keys(results).sort(),['base',...names].sort())
  const seen=new Map()
  for(const arm of ['base',...names]){
    const r=results[arm]
    assert.ok(links[arm]&&Number.isInteger(repairs[arm])&&r.hash)
    if(seen.has(r.hash))assert.deepEqual(seen.get(r.hash),r)
    seen.set(r.hash,r)
  }
  return {i,index,seat,players,fog,links,results,repairs,combat}
}
export function book(index){
  const db=setup(index),summary=get(db.dir,'summary'),rows=get(db.dir,'rows')
  assert.deepEqual(get(db.dir,'plan'),db.plan)
  assert.deepEqual([summary.key,summary.hash,rows.map(id)],[db.key,digest(rows),db.rows.map(id)])
  return {...db,summary,complete:rows}
}
export async function run(index,verify=false){
  const db=setup(index),{dir,key,plan,weights}=db
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    if(!verify&&closed)return book(index).summary
    const streams=new Map(),jobs=[]
    for(const map of plan.maps){
      const base=original(db,map),rng=base.one.data.combat
      streams.set(map.i,rng)
      for(const t of db.rows.filter(t=>t.i===map.i)){
        const {seat}=t
        for(const arm of ['base',...names]){
          if(!Object.hasOwn(t.results,arm)){
            jobs.push({key,dir,seat,map,arm,verify})
            continue
          }
          const g=arm==='base'?base:original(db,map,seat,arm)
          assert.deepEqual([g.one.data.combat,g.link,terminal(g.one.data,seat)],[rng,t.links[arm],t.results[arm]])
        }
      }
    }
    assert.equal(jobs.length,144)
    console.log(JSON.stringify({index,key,fill:jobs.length}))
    const parts=await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||3))
    const groups=Map.groupBy(parts,id)
    const rows=db.rows.map(t=>combine(t,groups.get(id(t)),streams.get(t.i)))
    const summary={key,index,n:parts.length,hash:digest(rows),repairs:parts.reduce((s,t)=>s+t.repairs,0)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const start=Number(process.argv[2]??52),end=Number(process.argv[3]??63)
  assert.ok(Number.isInteger(end)&&end>=start)
  for(let i=start;i<=end;i++)console.log(JSON.stringify(await run(i,process.argv.includes('--verify'))))
}
