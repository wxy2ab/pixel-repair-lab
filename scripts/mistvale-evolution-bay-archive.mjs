// One row per physical seat. Keep all execution references behind each
// unique winning command stream. These rows are post-search, not labels
// for the earlier rolling comparisons.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {book} from './mistvale-evolution-bay-train.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
const revision=version([import.meta.url,'mistvale-evolution-bay-return.mjs','mistvale-evolution-bay-more.mjs','mistvale-evolution-bay-train.mjs'])
const id=t=>t.i+'/'+t.seat
export function summarize(t,after){
  const {i,index,players,seat,terrain}=t
  const trials=Object.entries(t.results).map(([name,score])=>({name,score,link:t.links[name],stage:'panel'}))
  for(const {j,result,link} of t.more)trials.push({name:j.family+'-'+j.round,score:result,link,stage:'more'})
  for(const {j,result,link} of after)trials.push({name:j.q.policy+'-'+j.mode,score:result,link,stage:'return'})
  const outcomes=new Map()
  for(const {name,score,link,stage} of trials){
    assert.ok(link&&score.hash)
    if(!outcomes.has(score.hash))outcomes.set(score.hash,{score,sources:[]})
    const record=outcomes.get(score.hash)
    assert.deepEqual(score,record.score)
    record.sources.push({stage,name,link})
  }
  const wins=[...outcomes.values()].filter(t=>t.score.win)
    .sort((a,b)=>a.score.rounds-b.score.rounds||a.score.losses-b.score.losses)
  const fastest=wins[0]?.score.hash??null
  const safest=wins.slice().sort((a,b)=>a.score.losses-b.score.losses||a.score.rounds-b.score.rounds)[0]?.score.hash??null
  const front=wins.filter(v=>!wins.some(w=>improved(v.score,w.score))).map(v=>v.score.hash)
  return {i,index,players,seat,terrain,attempts:trials.length,distinct:outcomes.size,fastest,safest,front,wins}
}
export function archive(verify=false){
  const db=book(63),plan={revision,base:db.key,more:'014a2fd8c9d9c8011296def48b5ec5f4acd5dbf2085c6be9a5e2c25f3cf6f159',return:'bd415aa385d2df462ff101131abae020e81208f11eb08ad318cdeeddef76b17a',split:'search'}
  const sources={}
  for(const k of ['more','return']){
    const dir=join(home,k,plan[k]),p=get(dir,'plan'),s=get(dir,'summary'),r=get(dir,'rows')
    assert.deepEqual([digest(p),s.key,s.hash],[plan[k],plan[k],digest(r)])
    plan[k+'Hash']=s.hash
    sources[k]={p,s,r}
  }
  const {more:m,return:a}=sources
  assert.deepEqual([m.p.source,a.p.parent,a.p.source],[db.key,m.s.key,m.s.hash])
  assert.deepEqual(m.r.map(id),db.rows.map(id))
  assert.deepEqual(a.r.map(id),m.s.pending)
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  const csv=[['batch','map','seat','players','stage','name','rounds','losses','fastest','safest','pareto','hash','link']]
  const seats=[['batch','map','seat','players','attempts','distinct','wins','fastest','safest']]
  const rows=m.r.map((t,j)=>{
    const {more,combat,...r}=t
    assert.deepEqual(r,db.rows[j])
    const extra=a.r.find(v=>id(v)===id(t))
    if(extra){
      const {attempts,...original}=extra
      assert.deepEqual(original,t)
    }
    const q=summarize(t,extra?.attempts??[])
    const prefix=[t.index,t.i,t.seat,t.players]
    seats.push([...prefix,q.attempts,q.distinct,q.wins.length,q.fastest??'',q.safest??''])
    for(const {score,sources} of q.wins){
      const {rounds,losses,hash}=score
      for(const {stage,name,link} of sources)csv.push([...prefix,stage,name,rounds,losses,+(q.fastest===hash),
        +(q.safest===hash),+q.front.includes(hash),hash,link])
    }
    return q
  })
  const pending=rows.filter(t=>!t.wins.length).map(id)
  assert.deepEqual(pending,a.s.pending)
  const maps=[...Map.groupBy(rows,t=>t.i).values()]
  const summary={key,hash:digest(rows),n:rows.length,maps:maps.length,solved:rows.length-pending.length,
    allSeats:maps.filter(g=>g.every(t=>t.wins.length)).length,noSeat:maps.filter(g=>g.every(t=>!t.wins.length)).length,
    uniqueWins:rows.reduce((n,t)=>n+t.wins.length,0),several:rows.filter(t=>t.wins.length>1).length,
    tradeoffs:rows.filter(t=>t.fastest!==t.safest).length,records:csv.length-1,pending:digest(pending),
    executionCsv:table(dir,'wins',csv,verify),seatCsv:table(dir,'seats',seats,verify)}
  for(const [k,v] of Object.entries({rows,pending,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)archive(process.argv.includes('--verify'))
