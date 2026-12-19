// Compare economic edits with timing edits on a single command budget.
// Only the ranking phase may inspect the finished original. The simulator
// returns nothing from a proposed game that cannot be fully paid for.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {search} from './mistvale-evolution-ledger-retry.mjs'
import {joinTrials} from './mistvale-evolution-ledger-tempo.mjs'
import {tactics} from './mistvale-evolution-ledger-tactic.mjs'
import {union,id,index} from './mistvale-evolution-ledger-union.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
const revision=version([import.meta.url,...['ledger-union','ledger-tempo','ledger-tactic','ledger-retry',
 'sequence-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const choices=['focus6','focus7','split6','split7','save','draft','supply']
const orders=choices.flatMap(a=>choices.filter(b=>a!==b).map(b=>[a,b,...choices.filter(k=>k!==a&&k!==b)]))
export function combine(db){
  const both=index(joinTrials(...db.charges.map(t=>t.rows)))
  return [...db.economic.values()].map(t=>{
    const {i,seat,index,players,terrain}=t
    const burst=both.get(id(t))
    if(burst)assert.deepEqual([terrain,t.results.base],[burst.terrain,burst.results.base])
    const results={...t.results,...burst?.results}
    const available=[...Object.keys(t.trials),...(burst?.p??[]).flatMap(p=>p?tactics(p).map(a=>a+p.round):[])]
    const board=t.point?.proposal.board
    const publicState={players,limited:!burst,pressure:!!(board?.danger||burst?.p.some(p=>p?.threats)),
      fog:!!(board?.fog||burst?.p.some(p=>p?.fog)),hero:t.point?.proposal.original.action.kind==='hireHero'}
    return {i,seat,index,players,terrain,available,publicState,results}
  })
}
function buckets(s,r,prev,left,cap){
  const name=r.win?'improve':'rescue'
  const land=name+'/'+(s.limited?'limited':'open')
  const group=land+'/'+s.players
  const context=group+'/'+[+s.pressure,+s.hero,+s.fog,+r.timeout].join('')
  const price=left/cap<.4?'low':left/cap<.75?'mid':'full'
  return [land,group,context,land+'/'+prev,group+'/'+prev,group+'/'+prev+'/'+price]
}
function estimate(model,groups,k,left){
  // Shrink sparse conditional rates toward the unconditional arm. Each
  // level contains only counterfactuals from completed earlier maps.
  let chance=.15,price=900
  for(const [j,g] of groups.entries()){
    const m=model[g]?.[k]
    if(!m)continue
    const shrink=[8,15,30,12,18,36][j]
    chance=(m.hits+shrink*chance)/(m.n+shrink)
    price=(m.cost+shrink*price)/(m.n+shrink)
  }
  return chance*Math.min(1,(left/price)**1.25)/Math.pow(price,.18)
}
export function suggest(model,position,incumbent,available,used,left,cap){
  const groups=buckets(position,incumbent,used.at(-1)??'first',left,cap)
  return choices.filter(k=>available.includes(k)&&!used.includes(k))
    .map(k=>({k,value:estimate(model,groups,k,left)})).sort((a,b)=>b.value-a.value)[0]?.k
}
function observe(model,t,cap){
  const base=t.results.base
  for(const prev of ['first',...t.available]){
    if(prev!=='first'&&better(base,t.results[prev]))continue
    const left=cap-(prev==='first'?0:t.results[prev].actions)
    if(left<=0)continue
    const groups=buckets(t.publicState,base,prev,left,cap)
    for(const k of t.available){
      if(k===prev)continue
      const r=t.results[k]
      for(const g of groups.slice(prev==='first'?0:3,prev==='first'?3:undefined)){
        const cell=model[g]??={}
        const m=cell[k]??={n:0,hits:0,cost:0}
        m.hits+=Number(r.actions<=left&&better(base,r))
        m.n++;m.cost+=r.actions
      }
    }
  }
}
function test(model,t,limit,cap,list){
  const base=t.results.base
  const ask=(left,used)=>list?list.find(k=>t.available.includes(k)&&!used.includes(k)):
    suggest(model,t.publicState,base,t.available,used,left,cap)
  return search(base,t.available,ask,(k,left)=>t.results[k].actions<=left?t.results[k]:null,cap,limit)
}
function count(t,r,totals,k){
  const m=totals[k]??={seats:0,start:0,won:0,rescued:0,improved:0,spent:0,complete:0,partial:0,repeat:0}
  const b=t.results.base.win
  m.seats++;m.start+=+b;m.won+=Number(b||!!r.winner)
  if(r.winner)m[b?'improved':'rescued']++
  m.spent+=r.cost;m.complete+=r.used.length;m.partial+=+!!r.partial;m.repeat+=r.repeated
}
export function replay(rows,amount=1000){
  const model={},history=[],output=[],totals=[{},{}],players={}
  for(const [n,batch] of Map.groupBy(rows.toSorted((a,b)=>a.index-b.index),t=>t.index)){
    const before=digest(model)
    for(const t of batch){
      const cap=amount*t.players
      const {i,seat,index,players:p}=t
      const detail=players[p]??=[{},{}]
      const attempts=totals.map((v,j)=>{
        for(const order of orders){
          const k=order.slice(0,2).join('+'),r=test(model,t,j+1,cap,order)
          count(t,r,v,k);count(t,r,detail[j],k)
        }
        const r=test(model,t,j+1,cap)
        count(t,r,v,'ranked');count(t,r,detail[j],'ranked')
        return r
      })
      output.push({index,i,seat,players:p,cap,attempts})
    }
    for(const t of batch)observe(model,t,t.players*amount)
    history.push({n,before,after:digest(model)})
  }
  return {model,history,output,totals,players}
}
export function train(end=42,verify=false){
  const db=union(end),plan={revision,source:db.source,amount:1000,orders}
  const key=digest(plan),dir=join(home,'rank',key)
  const {model,history,output:rows,totals,players}=replay(combine(db),plan.amount)
  const summary={key,history,totals,players,hash:digest(rows),model:digest(model)}
  for(const [name,v] of Object.entries({plan,rows,model,summary}))write(dir,name,v,verify)
  return {dir,key,summary}
}
if(import.meta.main){
  const {key,summary}=train(Number(process.argv[2]??42),process.argv.includes('--verify'))
  console.log(JSON.stringify({key,budgets:summary.totals.map(t=>({
    ranked:t.ranked,top:Object.entries(t).filter(([k])=>k!=='ranked')
    .sort((a,b)=>b[1].rescued-a[1].rescued||b[1].improved-a[1].improved)[0]}))}))
}
