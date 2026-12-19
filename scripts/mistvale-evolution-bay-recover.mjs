// Lock the three opening policies *before* playing any of batches 94-99.
// Compare one real choice per seat. Shared choices run once; the opening
// replay asserts equality through the start of the controlled player's turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {design} from './mistvale-evolution-harbor-river-games.mjs'
import {frames} from './mistvale-evolution-bay-data.mjs'
import {execute} from './mistvale-evolution-harbor-family.mjs'
import {setup as cycle} from './mistvale-evolution-bay-cycle.mjs'
import {update,extend} from './mistvale-evolution-bay-feedback.mjs'
import {stable} from './mistvale-evolution-bay-stability.mjs'
import {pick} from './mistvale-evolution-bay-policy.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-cycle','bay-feedback','bay-stability','bay-data','bay-policy',
 'harbor-family','harbor-river-games','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-recover/'+revision
const path=(dir,map,seat,arm)=>join(dir,'games',map.i+'-'+(seat??'all')+'-'+arm+'.json.gz')
const labels=['base','frozen','weighted','effective']
function read(dir,key,map,seat,arm){
  const a=packed(path(dir,map,seat,arm))
  assert.equal(a.request,digest([key,map,seat,arm]))
  assert.equal(a.link,digest([a.request,a.one,a.receipt]))
  return a
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({key,dir,map,seat,arm,verify})=>{
    if(!weights){
      weights=get(dir,'weights')
      const plan=get(dir,'plan')
      assert.deepEqual([digest(weights),digest(plan)],[plan.weights,key])
    }
    const file=path(dir,map,seat,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,map,seat,arm])
      const one=game(M,weights,map,seat,seat===null?null:execute(arm))
      const receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const a=read(dir,key,map,seat,arm)
    if(verify)assert.deepEqual(check(M,map,a.one,seat),a.receipt)
    return a.link
  })
}
export function models(){
  const db=cycle()
  let state=db.state
  const frozen=update(state,64).policy
  for(let index=64;index<=87;index++){
    const dir=join(db.dir,'batch-'+index)
    const s=get(dir,'summary'),rows=get(dir,'rows')
    assert.deepEqual([s.hash,s.key,s.index],[digest(rows),db.key,index])
    state=extend(state,rows,index)
    assert.equal(s.next,digest(state))
  }
  const current=update(state,88)
  assert.deepEqual(current,get(join(db.dir,'batch-87'),'following'))
  const adjusted=stable(state,88)
  return {db,policies:{frozen,weighted:current.policy,effective:adjusted.policy},support:adjusted.stats}
}
export async function run(verify=false){
  const {db,policies,support}=models()
  const sources=Array.from({length:6},(_,j)=>design(94+j))
  const {domain,weights}=db.plan
  assert.ok(sources.every(t=>t.plan.domain===domain&&t.plan.weights===weights))
  const maps=sources.flatMap(t=>t.plan.maps.filter(m=>!m.config.townLimits?.actions).map(m=>({...m,index:t.plan.index})))
  const seen=new Set(db.model.rows.map(t=>t.terrain))
  for(let i=64;i<94;i++)for(const m of design(i).plan.maps)seen.add(m.terrain)
  for(const m of maps){assert.ok(!seen.has(m.terrain));seen.add(m.terrain)}
  const plan={revision,source:db.key,sources:sources.map(d=>d.key),domain,weights,maps,policies:digest(policies),
    support,primary:'effective vs weighted',split:'search',protocol:'Single opening choice on next six batches. No search-time selection.'}
  const key=digest(plan),dir=join(home,'recover',key)
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  const pool=jobs=>jobs.length?batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||4)):[]
  const job=(map,seat,arm)=>({map,seat,arm,key,dir,verify:closed})
  try{
    for(const [k,v] of Object.entries({plan,weights:sources[0].weights,policies}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,support}))
    const M=native()
    installKnownForts(M)
    await pool(maps.map(m=>job(m,null,'base')))
    const tasks=[],choices=[]
    for(const map of maps){
      const game=read(dir,key,map,null,'base')
      const f=frames(M,map,game.one)
      for(const [seat,a] of f.entries()){
        const {offset,hash,x}=a[1]
        const arms=Object.fromEntries(Object.entries(policies).map(([k,p])=>[k,pick(p.model,x)]))
        choices.push({i:map.i,seat,arms,offset,hash})
        for(const arm of new Set(Object.values(arms)))if(arm!=='base')tasks.push(job(map,seat,arm))
      }
    }
    assert.equal(choices.length,108)
    write(dir,'choices',choices,closed)
    await pool(tasks)
    const rows=choices.map(t=>{
      const {i,seat,arms,offset,hash}=t
      const map=maps.find(m=>m.i===i),base=read(dir,key,map,null,'base')
      const d=base.one.data,results={base:terminal(d,seat)},links={base:base.link},repairs={}
      for(const [k,arm] of Object.entries(arms)){
        const a=arm==='base'?base:read(dir,key,map,seat,arm),r=a.one.data
        assert.deepEqual([r.combat,r.terrain,digest(r.trace.slice(0,offset))],[d.combat,map.terrain,hash])
        assert.deepEqual(r.trace[offset].slice(0,2),[seat,1])
        results[k]=terminal(r,seat)
        links[k]=a.link
        repairs[arm]=r.repairs.filter(q=>q.seat===seat).length
      }
      return {index:map.index,i,players:map.config.sides,seat,arms,results,links,repairs}
    })
    const summary={key,hash:digest(rows),jobs:tasks.length,
      repairs:rows.reduce((s,t)=>s+Object.values(t.repairs).reduce((a,b)=>a+b,0),0),...report(rows,labels)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,arms:summary.all.arms,primary:summary.all.pairs.effectiveVsWeighted,repairs:summary.repairs}))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
