// Training side only. One arm per opening + continuation. Rank a path by
// its residual gain on seats where the paths tried so far behaved alike.
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export const arms=['wheel','chase','stores','early','reserve']
const count=(rows,f)=>rows.reduce((n,t)=>n+Number(f(t)),0)
const names=['prior',...arms]
const timing=arm=>['stores','early','reserve'].includes(arm)
export function state(players,events){
  if(players===2)return 'duel'
  return events.kills?'killed':events.hit?'hit':'none'
}
export function category(original,next){
  if(original.hash===next.hash)return 'same'
  if(improves(original,next))return 'gain'
  if(next.win)return 'trade'
  if(next.timeout)return 'timeout'
  return next.rounds>=original.rounds?'late':'early'
}
export function describe(row){
  const {i,index,seat,players,fog,stage,results}=row,b=results.prior
  const labels=Object.fromEntries(arms.map(a=>[a,category(b,results[a])]))
  return {i,index,seat,players,fog,stage,won:b.win,labels}
}
// Select the fixed two-arm baseline from previous batches only. Optimise
// pair coverage directly, since two individually strong arms may overlap.
export function fixed(data){
  const pairs=arms.flatMap((a,i)=>arms.slice(i+1).map(b=>[a,b]))
  const score=pair=>count(data,x=>pair.some(a=>x.labels[a]==='gain'))
  const best=pairs.sort((a,b)=>score(b)-score(a))[0]
  return best.sort((a,b)=>score([b])-score([a]))
}
export function fit(rows){
  const data=rows.map(describe)
  const policy={},pair={}
  for(const won of [true,false])pair[won]=fixed(data.filter(t=>t.won===won))
  for(const p of [2,3,4]){
    const block=rows.filter(t=>t.players===p),scores={prior:0}
    for(const a of arms){
      const change=t=>Number(t.results[a].win)-Number(t.results.prior.win)
      const groups=fn=>[...Map.groupBy(block,fn).values()].map(ts=>count(ts,change))
      const deltas=groups(t=>t.i)
      const risk=Math.sqrt(count(deltas,x=>x*x))
      const enough=groups(t=>t.index).filter(x=>x>0).length>=2
      scores[a]=enough?count(block,change)-risk:0
    }
    const pick=names.slice().sort((a,b)=>scores[b]-scores[a])[0]
    policy[p]={pick,scores}
  }
  return {policy,pair,data}
}
export function next(model,board,previous){
  const {players,fog,stage,won}=board
  // A continuation cannot fire before a first successful strike. Even
  // then it has no work in a duel. Keep all three opening times available.
  const avail=arms.filter(a=>(timing(a)||stage==='killed')&&!Object.hasOwn(previous,a))
  const scores={}
  for(const a of avail){
    let wins=0,n=0,repeats=0
    const groups=new Set()
    for(const row of model.data){
      if(row.won!==won)continue
      const related=row.stage===stage
      if(!timing(a)&&!related)continue
      const x=Object.entries(previous).reduce((w,[k,y])=>w*(row.labels[k]===y?2:.5),1)
      const weight=x*(row.players===players?1:.5)*(row.fog===fog?1:.55)*(related?1:.4)
      n+=weight
      const label=row.labels[a]
      if(label==='gain'){
        wins+=weight
        groups.add(row.index)
      }
      if(label==='same')repeats+=weight
    }
    // Shrink sparse estimates and limit single-batch influence. A
    // duplicated continuation still costs one complete rollout.
    scores[a]=(.65+wins*(groups.size<2?.55:1)-.09*repeats)/(5+n)
  }
  const arm=avail.sort((a,b)=>scores[b]-scores[a])[0]
  return {arm,scores}
}
export function evaluate(model,row,run,adaptive=true){
  const {players,fog,stage}=row,original=row.results.prior
  const board={players,fog,stage,won:original.win}
  const seen={},tried=[]
  let best=original
  for(let i=0;i<2;i++){
    const order=adaptive?next(model,board,seen):{arm:model.pair[board.won][i]}
    const t=run(order.arm)
    const label=category(original,t)
    seen[order.arm]=label
    tried.push({...order,label})
    if(improves(best,t))best=t
  }
  return {tried,gain:improves(original,best),best,duplicates:count(tried,t=>t.label==='same')}
}
