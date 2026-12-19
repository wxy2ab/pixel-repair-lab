// Retrospective replay of logged optimizer queries. The incumbent has
// already finished. No trial outcome is available until it is fully paid.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
import {home} from './mistvale-evolution-adapt-stats.mjs'
import {load,exposure} from './mistvale-evolution-adapt-economy.mjs'
import {rank,update,routes} from './mistvale-evolution-adapt-memory.mjs'

export function economy(t){
  const result={}
  let prior
  for(const f of t.frames){
    const x=exposure(f,prior)
    const flags=f.round===7?['recruited3','moreHeroGold','earlyContact']:
      f.round===13?['buildings6','income20','anyLoss']:['stock30','lost8','replenished']
    for(const k of flags)result[k]=t.players+'/'+Number(x[k])
    prior=f
  }
  return result
}
export function order(model,past,row,budget,previous=null,hit=false){
  const ranking=rank(model,row,previous,hit)
  if(!Number.isFinite(budget))return ranking
  const base=row.results.base
  // Estimate completion at the remaining allowance. Normalize a prior
  // sample partly by the observed length of this seat's original game.
  for(const q of ranking){
    let n=0,completed=0
    for(const t of past){
      if(!t.available[q.name])continue
      const weight=t.players===row.players?1:.18
      const scale=Math.sqrt(base.actions/t.results.base.actions)
      n+=weight
      if(t.results[q.name].actions*Math.max(.65,Math.min(1.55,scale))<=budget)completed+=weight
    }
    q.finish=(completed+4*Math.min(1,budget/base.actions))/(n+4)
    q.score*=q.finish
  }
  return ranking.sort((a,b)=>b.score-a.score)
}
export function query(row,choose,limit){
  let best='base',spent=0
  const used=[]
  for(let j=0;j<2&&spent<limit;j++){
    const k=choose(limit-spent,used[0],best!=='base')
    if(!k)break
    assert.ok(row.available[k]&&!used.includes(k))
    const cost=row.results[k].actions
    if(spent+cost>limit)return {best,used,spent:limit,partial:k}
    spent+=cost
    used.push(k)
    if(better(row.results[best],row.results[k]))best=k
  }
  return {best,used,spent,partial:null}
}
export function run(source,verify=false){
  assert.match(source,/^[a-f0-9]{64}$/)
  const archive=join(home,'evidence',source),records=get(archive,'rows')
  assert.equal(source,digest(get(archive,'plan')))
  assert.equal(digest(records),get(archive,'summary').hash)
  const eco=load(),bySeat=new Map(eco.rows.map(t=>[t.i+'/'+t.seat,t]))
  const revision=version([import.meta.url,'mistvale-evolution-adapt-memory.mjs'])
  const plan={source,revision,corpus:eco.key,exposure:digest(exposure.toString()),cap:1000}
  const key=digest(plan),dir=join(home,'budget',key)
  const rows=[],past=[],model={},fixed=routes.flatMap(a=>routes.filter(b=>b!==a).map(b=>[a,b]))
  const totals={}
  for(const [n,group] of Map.groupBy(records,t=>t.index)){
    const tasks=group.map(t=>{
      const f=bySeat.get(t.i+'/'+t.seat)
      assert.deepEqual([f.terrain,f.hash],[t.terrain,t.results.base.hash])
      return {...t,scene:{...t.scene,...economy(f)}}
    })
    const before=digest(model)
    for(const t of tasks){
      if(n===33)continue
      const trials={}
      for(const mode of ['full','limited']){
        const cap=mode==='full'?Infinity:plan.cap*t.players
        const policies=Object.fromEntries(fixed.map(([a,b])=>{
          const list=[...new Set([a,b,...routes])].filter(k=>t.available[k])
          return [a+'-'+b,(_,p)=>list[Number(!!p)]]
        }))
        policies.memory=(budget,p,hit)=>order(model,past,t,budget,p,hit)[0]?.name
        const totalsHere=totals[mode]??={}
        for(const [name,policy] of Object.entries(policies)){
          const attempt=query(t,policy,cap)
          const x=totalsHere[name]??={name,rescued:0,polished:0,spent:0,partial:0,attempts:0}
          if(attempt.best!=='base')x[t.results.base.win?'polished':'rescued']++
          x.spent+=attempt.spent;x.partial+=+!!attempt.partial;x.attempts+=attempt.used.length
          if(name==='memory')trials[mode]=attempt
        }
      }
      rows.push({n,i:t.i,seat:t.seat,before,scene:t.scene,trials})
    }
    update(model,tasks)
    past.push(...tasks)
  }
  const summary={key,hash:digest(rows),model:digest(model),n:rows.length,totals}
  for(const [k,value] of Object.entries({plan,rows,summary,model}))write(dir,k,value,verify)
  for(const [k,a] of Object.entries(totals)){
    const best=Object.values(a).filter(t=>t.name!=='memory').sort((a,b)=>b.rescued-a.rescued||b.polished-a.polished)
    console.log(key,k,a.memory,best.slice(0,2))
  }
  return {key,dir,model,summary}
}
if(import.meta.main)run(process.argv[2],process.argv.includes('--verify'))
