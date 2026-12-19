// Merge against the full historical command streams (including losses).
// An execution is identified by the physical map, seat and complete trace.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,control,check} from './mistvale-evolution-toll-eval-control.mjs'
import {home as bay} from './mistvale-evolution-bay-complete.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {arms,panel,home,where} from './mistvale-evolution-delta-games.mjs'
import {book as extra} from './mistvale-evolution-delta-extra.mjs'
import {book as after} from './mistvale-evolution-delta-after.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const revision=version([import.meta.url,...['delta-extra','delta-games','delta-policy','delta-after',
  'delta-hard-index','harbor-rerank','fork-play','toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
export function combine(t,list){
  const map=new Map()
  for(const {stage,name,link,score} of list){
    assert.ok(name&&link&&score.hash)
    if(!map.has(score.hash))map.set(score.hash,{score,sources:[]})
    const item=map.get(score.hash)
    assert.deepEqual(score,item.score)
    item.sources.push({stage,name,link})
  }
  const wins=[...map.values()].filter(t=>t.score.win)
    .sort((a,b)=>a.score.rounds-b.score.rounds||a.score.losses-b.score.losses)
  const fastest=wins[0]?.score.hash??null
  const safest=wins.slice().sort((a,b)=>a.score.losses-b.score.losses||a.score.rounds-b.score.rounds)[0]?.score.hash??null
  const front=wins.filter(v=>!wins.some(w=>improved(v.score,w.score))).map(v=>v.score.hash)
  return {...t,wins,fastest,safest,front,attempts:list.length,distinct:map.size}
}
export function setup(){
  const supplement=extra(),prior=supplement.src
  const {source}=prior,more=get(join(bay,'more',source.plan.more),'rows')
  assert.equal(digest(more),source.plan.moreHash)
  const post=[after(43,49),after(50,63)]
  const batches=Array.from({length:21},(_,k)=>panel(k+43))
  const plan={revision,split:'search',prior:prior.key,extra:supplement.key,
    batches:batches.map(t=>t.summary.hash),after:post.map(t=>[t.key,t.summary.hash])}
  const key=digest(plan)
  return {prior,more,post,batches,supplement,dir:join(home,'archive',key),plan,key}
}
function replay(M,prior,r,arm){
  const db=data(r.index),map=db.maps.find(t=>t.i===r.i)
  const {dir}=where(r.index),file=join(dir,'games',[r.i,r.seat,arm].join('-')+'.json.gz')
  const {request,one,receipt,link}=packed(file)
  assert.deepEqual([link,digest([request,one,receipt]),terminal(one.data,r.seat)],
    [r.links[arm],link,r.results[arm]])
  assert.deepEqual(check(M,map,one,r.seat),receipt)
  const repeat=game(M,prior.source.weights,map,r.seat,(M,ctx,spec,record)=>
    policy(M,ctx,control(M,ctx,spec),record,()=>arm))
  assert.equal(digest(repeat),digest(one))
  return {i:r.i,seat:r.seat,arm,link,hash:one.data.hash}
}
export function archive(verify=false){
  const {prior,more,post,batches,supplement,dir,plan,key}=setup()
  const closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  const M=native()
  installKnownForts(M)
  const history=new Map(),trials=[],proofs=[]
  for(const [k,r] of more.entries()){
    const t=prior.rows[k]
    assert.equal(id(t),id(r))
    assert.equal(t.terrain,r.terrain)
    const a=Object.entries(r.results).map(([name,score])=>({stage:'panel',name,link:r.links[name],score}))
    for(const {j,result:score,link} of r.more)a.push({stage:'more',name:j.family+'-'+j.round,score,link})
    const ext=prior.source.previous.find(t=>id(t)===id(r))
    for(const {j,result:score,link} of ext?.attempts??[])a.push({stage:'return',name:j.q.policy+'-'+j.mode,score,link})
    for(const u of prior.trials.filter(t=>id(t)===id(r)))a.push({stage:'delta-hard',name:u.name,score:u.score,link:u.link})
    assert.deepEqual(combine(t,a),t)
    history.set(id(t),a)
  }
  function insert(t,stage,name,link,score,repairs){
    const {i,index,seat,players}=t,group=history.get(id(t))
    const repeated=group.find(v=>v.score.hash===score.hash)
    const v={stage,name,link,score}
    group.push(v)
    trials.push({i,index,seat,players,...v,repairs,same:repeated?.link??null})
  }
  const rows=batches.flatMap(t=>t.rows)
  assert.deepEqual(rows.map(id),prior.rows.map(id))
  for(const r of rows)for(const a of arms){
    insert(r,'delta',a,r.links[a],r.results[a],r.reports[a].repairs)
    if(r.results[a].win&&prior.pending.includes(id(r)))proofs.push(replay(M,prior,r,a))
  }
  for(const {j,result,link,repairs} of supplement.rows)insert(j,'invest',j.name,link,result,repairs)
  for(const study of post)for(const {j,result,link,repairs} of study.rows)insert(j,'after',j.arm+'-'+j.mode,link,result,repairs)
  const final=prior.rows.map(t=>combine(t,history.get(id(t))))
  const maps=[...Map.groupBy(final,t=>t.i).values()]
  const pending=final.filter(t=>!t.wins.length).map(id)
  const added=prior.pending.filter(k=>!pending.includes(k))
  const seats=[['batch','map','seat','players','attempts','distinct','wins','fastest','safest','new_win']]
  const wins=[['batch','map','seat','players','stage','name','rounds','losses','fastest','safest','pareto','hash','link']]
  const csv=[['batch','map','seat','players','stage','name','win','timeout','rounds','losses','hash','link','repeated_link','repairs']]
  for(const t of final){
    const p=[t.index,t.i,t.seat,t.players]
    seats.push([...p,t.attempts,t.distinct,t.wins.length,t.fastest??'',t.safest??'',+added.includes(id(t))])
    for(const {score,sources} of t.wins)for(const {stage,name,link} of sources){
      const {rounds,losses,hash}=score
      wins.push([...p,stage,name,rounds,losses,+(t.fastest===hash),+(t.safest===hash),+t.front.includes(hash),hash,link])
    }
  }
  for(const t of trials){
    const r=t.score
    csv.push([t.index,t.i,t.seat,t.players,t.stage,t.name,+r.win,+r.timeout,r.rounds,r.losses,r.hash,t.link,t.same??'',t.repairs])
  }
  const sum=f=>final.reduce((n,t)=>n+f(t),0)
  const summary={key,hash:digest(final),pending:digest(pending),trials:digest(trials),proofs:digest(proofs),
    seats:final.length,solved:final.length-pending.length,added,maps:maps.length,allSeats:maps.filter(g=>g.every(r=>r.wins.length)).length,
    noSeat:maps.filter(g=>!g.some(t=>t.wins.length)).length,
    uniqueWins:sum(t=>t.wins.length),several:sum(t=>+(t.wins.length>1)),tradeoffs:sum(t=>+(t.fastest!==t.safest)),
    attempts:sum(t=>t.attempts),distinct:sum(t=>t.distinct),extra:trials.length,repeated:trials.filter(t=>t.same).length,
    repairs:trials.reduce((n,t)=>n+t.repairs,0),winsCsv:table(dir,'wins',wins,closed),
    seatsCsv:table(dir,'seats',seats,closed),trialsCsv:table(dir,'trials',csv,closed)}
  assert.equal(summary.attempts,prior.rows.reduce((n,t)=>n+t.attempts,0)+trials.length)
  assert.equal(summary.distinct,prior.rows.reduce((n,t)=>n+t.distinct,0)+summary.extra-summary.repeated)
  for(const [k,v] of Object.entries({rows:final,pending,trials,proofs,summary}))write(dir,k,v,closed)
  console.log(JSON.stringify({key,added,pending,solved:summary.solved,unique:summary.uniqueWins,repairs:summary.repairs}))
}
if(import.meta.main)archive(process.argv.includes('--verify'))
