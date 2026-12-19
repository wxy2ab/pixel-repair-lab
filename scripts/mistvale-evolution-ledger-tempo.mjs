import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {observe} from './mistvale-evolution-pivot-learn.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {burst} from './mistvale-evolution-ledger-burst.mjs'
import {search} from './mistvale-evolution-ledger-retry.mjs'
import {tactics,state,head,value,governor,tactic} from './mistvale-evolution-ledger-tactic.mjs'

const revision=version([import.meta.url,...['ledger-tactic','ledger-burst','ledger-retry',
  'ledger-gale','pivot-learn','sequence-learn','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const key=(r,k)=>k==='base'?k:k+r
const options=t=>t.p.flatMap(p=>p?tactics(p).map(k=>({name:key(p.round,k),p,k})):[])
export function player(net){
  return Object.fromEntries(Object.entries(net.live).map(([k,h])=>[k,{n:h.n,w:[...h.w]}]))
}
export function liveChoice(model,positions){
  const act=governor(model)
  for(const p of positions){
    const k=act(p)
    if(k!=='base')return key(p.round,k)
  }
  return 'base'
}
function context(p,k,r){
  return {tag:(r.win?'improve/':'recover/')+head(p,k),
    x:[...state(p),+r.timeout,Math.min(1,r.actions/2600),Math.min(1,r.losses/r.rounds)]}
}
// Batch-frozen late decisions give the continuation value of waiting.
// Using the best late outcome in hindsight here would teach clairvoyance.
export function learn(net,batch){
  const previous=player(net),next=structuredClone(net)
  for(const t of batch){
    const {results:r,p:[,later]}=t
    const wait=later?key(7,tactic(previous,later)):'base'
    const paths=options(t)
    for(const {p,k,name} of paths){
      const reward=r[name],ref=p.round===6?r[wait]:r.base
      assert.ok(reward?.actions>0&&typeof reward.win==='boolean')
      observe(next.live,head(p,k),state(p),Number(reward.win)-Number(ref.win))
      const {tag,x}=context(p,k,r.base)
      const success=better(r.base,reward)
      observe(next.search,tag,x,+success-.18)
      observe(next.cost,tag,x,Math.log(reward.actions/r.base.actions))
      for(const other of paths){
        if(other.name===name||better(r.base,r[other.name]))continue
        const h=next.after[tag+'/'+other.name]??={n:0,hits:0}
        h.n++;h.hits+=+success
      }
    }
  }
  return next
}
// Both positions are already in the completed baseline. A second choice
// may use that the first paid attempt failed, never an unpurchased result.
export function rank(net,paths,base,used,left){
  return paths.filter(a=>!used.includes(a.name)).map(({p,k,name})=>{
    const {tag,x}=context(p,k,base)
    let chance=Math.min(.99,Math.max(.01,.18+value(net.search[tag],x)))
    const prev=net.after[tag+'/'+used.at(-1)]
    if(prev)chance=(chance*10+prev.hits)/(10+prev.n)
    const cost=base.actions*Math.exp(Math.max(-1,Math.min(1,value(net.cost[tag],x))))
    return {name,chance,cost,score:chance*Math.min(1,(left/cost)**2)/Math.sqrt(cost)}
  }).sort((a,b)=>b.score-a.score)
}
const orders=['focus6','focus7','split6','split7']
function compare(net,t,cap,limit){
  const paths=options(t),available=paths.map(a=>a.name)
  const {base}=t.results
  const run=(name,left)=>t.results[name].actions<=left?t.results[name]:null
  const attempts=ask=>search(base,available,ask,run,cap,limit)
  const out={}
  for(const first of orders){
    const list=[first,...orders.filter(k=>k!==first)]
    out[first]=attempts((left,used)=>list.find(k=>available.includes(k)&&!used.includes(k)))
  }
  out.ranked=attempts((left,used)=>rank(net,paths,base,used,left)[0]?.name)
  return out
}
function budget(rows,index){
  const all={}
  for(const row of rows)for(const [name,t] of Object.entries(row.budget[index])){
    const r=all[name]??={start:0,rescued:0,improved:0,won:0,cost:0,repeats:0,partial:0,finished:0}
    r.cost+=t.cost;r.finished+=t.used.length;r.partial+=+!!t.partial;r.repeats+=t.repeated
    const old=row.results.base.win
    r.start+=+old
    if(t.winner)r[old?'improved':'rescued']++
    r.won+=Number(old||!!t.winner)
  }
  return all
}
const id=t=>t.i+'/'+t.seat
export function joinTrials(early,late){
  const map=new Map(late.map(t=>[id(t),t]))
  assert.equal(map.size,late.length)
  const rows=early.map(t=>{
    const {i,seat,index,terrain,players}=t,v=map.get(id(t))
    assert.ok(v&&map.delete(id(t)))
    assert.deepEqual([index,terrain,players,t.results.base],[v.index,v.terrain,v.players,v.results.base])
    const p=[t.trials.focus.p,v.trials.focus.p]
    for(const [j,q] of p.entries())if(q)assert.deepEqual([q.players,q.round],[players,6+j])
    return {i,seat,index,terrain,players,p,results:{base:t.results.base,focus6:t.results.focus,
      split6:t.results.split,focus7:v.results.focus,split7:v.results.split}}
  })
  assert.equal(map.size,0)
  return rows
}
export function replay(data,cap){
  let net={live:{},cost:{},search:{},after:{}}
  const rows=[],history=[]
  for(const [n,batch] of Map.groupBy(data.toSorted((a,b)=>a.index-b.index),t=>t.index)){
    const before=digest(net),weights=player(net)
    const selected=batch.map(t=>{
      const choice=liveChoice(weights,t.p)
      return {...t,choice,results:{...t.results,learned:t.results[choice]},
        budget:[1,2].map(limit=>compare(net,t,t.players*cap,limit))}
    })
    rows.push(...selected)
    net=learn(net,batch)
    history.push({n,before,model:digest(net),wins:selected.filter(t=>t.results.learned.win).length})
  }
  return {rows,history,net,player:player(net)}
}
export function tempo(verify=false){
  const six=burst(6),seven=burst(7)
  const plan={revision,cap:1000,panels:[six,seven].map(t=>[t.key,digest(t.summary)])}
  const key=digest(plan),dir=join(home,'tempo',key)
  const {rows,history,net,player}=replay(joinTrials(six.rows,seven.rows),plan.cap)
  const names=['base',...orders,'learned']
  const summary={key,hash:digest(rows),model:digest(net),player:digest(player),history,
    play:report(rows,names),budget:[0,1].map(j=>budget(rows,j)),
    choices:Object.fromEntries(names.slice(0,-1).map(k=>[k,rows.filter(t=>t.choice===k).length]))}
  for(const [k,v] of Object.entries({plan,rows,model:net,player,summary}))write(dir,k,v,verify)
  return {key,summary,dir,rows,player}
}
if(import.meta.main){
  const {key,summary:s}=tempo(process.argv.includes('--verify'))
  console.log(JSON.stringify({key,arms:s.play.all.arms,paired:s.play.all.pairs.learnedVsBase,
    choices:s.choices,ranked:s.budget.map(t=>t.ranked)}))
}
