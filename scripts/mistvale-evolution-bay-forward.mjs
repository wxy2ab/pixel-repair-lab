// Fresh search maps only. Interleave competing search schedules over the
// same panels. A scheduler sees only the results of its own paid path,
// even if another schedule has already played the same decision.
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
import {execute,families} from './mistvale-evolution-harbor-family.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {train} from './mistvale-evolution-bay-backtest.mjs'
import {begin,add,reveal,next,evaluate,modes,totals} from './mistvale-evolution-bay-schedule.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-contact','bay-backtest','bay-schedule','bay-data','bay-policy',
 'harbor-family','harbor-contact','harbor-rerank','harbor-river-games','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-forward/'+revision
const path=(dir,map,seat,arm)=>join(dir,'games',map.i+'-'+(seat??'all')+'-'+arm+'.json.gz')
const jobId=({map,seat,arm})=>map.i+'/'+(seat??'all')+'/'+arm
function read(dir,key,map,seat,arm){
  const a=packed(path(dir,map,seat,arm))
  assert.equal(a.request,digest([key,map,seat,arm]))
  assert.equal(a.link,digest([a.request,a.one,a.receipt,a.contacts]))
  return a
}
function contact(M,map,one,seat){
  const ids=seat===null?map.config.races.map((_,j)=>j):[seat]
  return Object.fromEntries(ids.map(j=>[j,encounter(M,{proof:{row:{config:map.config,seat:j}}},one.data)]))
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({key,dir,map,seat,arm,verify})=>{
    if(!weights){
      weights=get(dir,'weights')
      const stage=get(dir,'stage')
      assert.equal(digest(weights),stage.weights)
      assert.equal(key,digest(stage))
    }
    const file=path(dir,map,seat,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,map,seat,arm])
      const one=game(M,weights,map,seat,seat===null?null:execute(arm))
      const receipt=check(M,map,one,seat)
      const contacts=contact(M,map,one,seat)
      compress(file,{request,one,receipt,contacts,link:digest([request,one,receipt,contacts])})
    }
    const a=read(dir,key,map,seat,arm)
    if(verify){
      assert.deepEqual(check(M,map,a.one,seat),a.receipt)
      assert.deepEqual(contact(M,map,a.one,seat),a.contacts)
    }
    return a.link
  })
}
function pool(jobs){
  return jobs.length?batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||3)):[]
}
export function setup(){
  const {history,terrains}=train()
  const plan={revision,history:digest(history),split:'search',modes,families,start:88,last:93,budget:3,
    protocol:'Frozen schedule comparison, common first attempt and equal branch count. No future or counterfactual results in selection.'}
  const key=digest(plan)
  return {history,terrains,key,plan,dir:join(home,'forward',key)}
}
export async function run(verify=false){
  const {history,terrains,key,plan,dir}=setup()
  const release=verify?()=>{}:lock(dir),M=native()
  installKnownForts(M)
  try{
    write(dir,'plan',plan,verify)
    const all=[],inputs=[]
    console.log(JSON.stringify({key,plan}))
    for(let index=plan.start;index<=plan.last;index++){
      const db=design(index),sub=join(dir,'batch-'+index)
      const maps=db.plan.maps.filter(t=>!t.config.townLimits?.actions).map(t=>({...t,index}))
      assert.equal(maps.length,6)
      for(const m of maps){assert.ok(!terrains.has(m.terrain));terrains.add(m.terrain)}
      const stage={key,index,source:db.key,domain:db.plan.domain,weights:db.plan.weights}
      const request=digest(stage)
      const closed=verify||existsSync(join(sub,'summary.json'))
      for(const [k,v] of Object.entries({stage,weights:db.weights}))write(sub,k,v,closed)
      const job=(map,seat,arm)=>({map,seat,arm,dir:sub,key:request,verify:closed})
      if(!closed||verify)await pool(maps.map(m=>job(m,null,'base')))
      const paid=new Set(),rows=[],baseRng=new Map()
      for(const map of maps){
        const g=read(sub,request,map,null,'base')
        const data=g.one.data,turns=frames(M,map,g.one)
        baseRng.set(map.i,data.combat)
        for(const [seat,v] of turns.entries()){
          const t={index,i:map.i,seat,players:map.config.sides,one:v[1].x,
            results:{base:terminal(data,seat)},contact:{base:g.contacts[seat]}}
          const states=Object.fromEntries(modes.map(k=>[k,begin(t)]))
          rows.push({...t,states,paths:Object.fromEntries(modes.map(k=>[k,[]])),links:{base:g.link},repairs:{}})
        }
      }
      assert.equal(rows.length,18)
      for(let turn=1;turn<=plan.budget;turn++){
        const jobs=new Map()
        const choices=rows.map(t=>{
          const map=maps.find(m=>m.i===t.i)
          const decisions=Object.fromEntries(modes.map(mode=>[mode,next(history,t.states[mode],mode)]))
          if(turn===1)assert.equal(new Set(Object.values(decisions).map(t=>t.arm)).size,1)
          for(const {arm} of Object.values(decisions)){
            const q=job(map,t.seat,arm),id=jobId(q)
            if(!paid.has(id))jobs.set(id,q)
          }
          return {i:t.i,seat:t.seat,decisions}
        })
        write(sub,'choices-'+turn,choices,closed)
        if(!closed||verify)await pool([...jobs.values()])
        for(const [id,{map,seat,arm}] of jobs){
          const a=read(sub,request,map,seat,arm),d=a.one.data
          assert.deepEqual([d.terrain,d.combat],[map.terrain,baseRng.get(map.i)])
          const t=rows.find(t=>t.i===map.i&&t.seat===seat)
          t.links[arm]=a.link
          t.contact[arm]=a.contacts[seat]
          t.results[arm]=terminal(d,seat)
          t.repairs[arm]=d.repairs.filter(q=>q.seat===seat).length
          paid.add(id)
        }
        for(const [j,t] of rows.entries())for(const mode of modes){
          const option=choices[j].decisions[mode]
          t.states[mode]=add(t.states[mode],reveal(t,option.arm))
          t.paths[mode].push({option,summary:evaluate(t.states[mode])})
        }
      }
      const summary={index,n:rows.length,hash:digest(rows),paid:paid.size,request,totals:totals(rows,[1,3]),
        repairs:rows.reduce((v,t)=>v+Object.values(t.repairs).reduce((a,b)=>a+b,0),0)}
      for(const [k,v] of Object.entries({rows,summary}))write(sub,k,v,closed)
      all.push(...rows)
      inputs.push(digest(summary))
      console.log(JSON.stringify({index,paid:paid.size,cumulative:totals(all,[3])}))
    }
    const summary={key,n:all.length,inputs,hash:digest(all),totals:totals(all,[1,2,3]),
      players:Object.fromEntries([...Map.groupBy(all,t=>t.players)].map(([k,g])=>[k,totals(g,[3])]))}
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,n:all.length,totals:summary.totals}))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
