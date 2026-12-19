// All decisions before round four match the already archived truce control.
// Branches are fully played. Never filter by anchor victory or by response.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check,control,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {setup as full} from './mistvale-evolution-bay-complete.mjs'
import {data,load} from './mistvale-evolution-bay-data.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {policy,scripts} from './mistvale-evolution-delta-policy.mjs'

const url=new URL(import.meta.url)
export const revision=version([url.href,...sources('mistvale-evolution-delta-policy.mjs'),
  ...['bay-complete','bay-data','harbor-contact','toll-eval-control','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='delta/'+revision
export const home=join(root,'training/mistvale/evolution/delta')
export const arms=Object.keys(scripts)
const fileOf=(dir,j)=>join(dir,'games',j.i+'-'+j.seat+'-'+j.arm+'.json.gz')
export function read(dir,key,j,map){
  const h=packed(fileOf(dir,j))
  assert.equal(h.request,digest([key,j,map]))
  assert.equal(h.link,digest([h.request,h.one,h.receipt]))
  return h
}
export function inspect(one,seat){
  const ts=one.data.trace,plans=one.observations.map(({offset,value:{x,go,name}})=>{
    assert.deepEqual(ts[offset].slice(0,2),[seat,x.round])
    return {x,go,name,offset,prefix:digest(ts.slice(0,offset))}
  })
  const actions=one.orders[seat].filter(t=>t.stage==='command/delta')
  return {plans,moves:actions.length,first:actions[0]?.round??null,
    shots:actions.filter(t=>t.action.kind==='attack').length,repairs:one.data.repairs.filter(t=>t.seat===seat).length}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const cache=new Map()
  await batch(url,tag,null,({key,dir,j,map,verify})=>{
    if(!cache.has(key)){
      const weights=get(dir,'weights'),plan=get(dir,'plan')
      assert.deepEqual([digest(weights),digest(plan),scripts,revision],[plan.weights,key,plan.scripts,plan.revision])
      cache.set(key,weights)
    }
    const file=fileOf(dir,j),request=digest([key,j,map])
    const play=()=>game(M,cache.get(key),map,j.seat,(M,ctx,spec,record)=>
      policy(M,ctx,control(M,ctx,spec),record,()=>j.arm))
    const fresh=!existsSync(file)
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,j.seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,receipt,link}=read(dir,key,j,map)
    if(!fresh)assert.deepEqual(check(M,map,one,j.seat),receipt)
    const d=one.data
    assert.deepEqual([d.terrain,d.combat],[map.terrain,j.combat])
    assert.equal(digest(d.trace.slice(0,j.offset)),j.prefix)
    const report=inspect(one,j.seat)
    const result=terminal(d,j.seat)
    const contact=encounter(M,{proof:{row:{config:map.config,seat:j.seat}}},d)
    return {j,report,link,result,contact}
  })
}
export function where(index){
  const b=load(index),plan={index,revision,scripts,weights:b.weights,source:b.hash,domain:b.domain,split:'search'}
  const key=digest(plan)
  return {b,plan,key,dir:join(home,'panel',key)}
}
export function panel(index){
  const {dir,key,plan,b}=where(index)
  const rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([get(dir,'plan'),summary.key,summary.hash],[plan,key,digest(rows)])
  assert.deepEqual(rows.map(t=>[t.i,t.seat,t.links.base]),b.rows.map(t=>[t.i,t.seat,t.links.base]))
  return {rows,summary}
}
function prep(index,weights,verify){
  const {dir,key,plan,b}=where(index),db=data(index)
  assert.deepEqual([digest(weights),db.weights,db.domain],[plan.weights,plan.weights,plan.domain])
  const closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  write(dir,'weights',weights,closed)
  const rows=[],jobs=[]
  for(const map of db.maps){
    const {one,link}=db.load(map,null,'base'),d=one.data
    for(const t of b.rows.filter(t=>t.i===map.i)){
      const {i,seat,terrain,players}=t
      assert.deepEqual([terrain,link,terminal(d,seat)],[map.terrain,t.links.base,t.results.base])
      const o=d.trace.findIndex(([p,r])=>p===seat&&r>=4),offset=o<0?d.trace.length:o
      const prefix=digest(d.trace.slice(0,offset))
      rows.push({index,i,seat,terrain,players,links:{base:link},results:{base:t.results.base},reports:{},contact:{}})
      for(const arm of arms)jobs.push({key,dir,map,j:{i,seat,arm,combat:d.combat,offset,prefix},verify:closed})
    }
  }
  assert.equal(rows.length,18)
  return {key,dir,rows,jobs,closed,index}
}
function collect(db,replies){
  const {dir,key,jobs,rows,closed,index}=db
  for(const [k,{j,report,link,result,contact}] of replies.entries()){
    assert.deepEqual(j,jobs[k].j)
    const t=rows[Math.floor(k/arms.length)]
    t.links[j.arm]=link
    t.results[j.arm]=result
    t.reports[j.arm]=report
    t.contact[j.arm]=contact
  }
  for(const r of rows){
    const a=Object.values(r.reports).map(t=>t.plans[0])
    for(const e of a)assert.deepEqual([e?.x,e?.prefix],[a[0]?.x,a[0]?.prefix])
    if(!a[0])assert.ok(Object.values(r.results).every(t=>t.hash===r.results.base.hash))
  }
  const wins=Object.fromEntries(['base',...arms].map(a=>[a,rows.filter(t=>t.results[a].win).length]))
  const summary={index,key,hash:digest(rows),n:replies.length,wins,solved:rows.filter(t=>Object.values(t.results).some(r=>r.win)).length,
    repairs:replies.reduce((n,v)=>n+v.report.repairs,0)}
  write(dir,'rows',rows,closed)
  write(dir,'summary',summary,closed)
  console.log(JSON.stringify(summary))
}
export async function run(first,last,verify=false){
  assert.ok(first>=43&&last>=first)
  const weights=full(63).weights
  const release=lock(join(home,'panel',revision))
  try{
    for(let at=first;at<=last;){
      const group=[],start=Date.now()
      for(let n=at===first?1:3;n>0&&at<=last;n--,at++){
        if(!verify&&existsSync(join(where(at).dir,'summary.json'))){console.log(JSON.stringify(panel(at).summary));continue}
        group.push(prep(at,weights,verify))
      }
      if(!group.length)continue
      const jobs=group.flatMap(t=>t.jobs)
      console.log(JSON.stringify({start:group[0].index,jobs:jobs.length,revision}))
      const replies=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||4))
      assert.equal(replies.length,jobs.length)
      for(const g of group)collect(g,replies.splice(0,g.jobs.length))
      console.log(JSON.stringify({seconds:(Date.now()-start)/1000}))
    }
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(Number(process.argv[2]??43),Number(process.argv[3]??63),process.argv.includes('--verify'))
