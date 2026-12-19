// All trials share a map, seat and combat stream. Exact ordered command
// prefixes form a trie. Only a fully paid finish may provide a label.
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

export function bank(tape,reuse){
  const root=new Map()
  return (k,limit)=>{
    if(!Number.isSafeInteger(limit)||limit<=0)throw Error('Bad budget')
    const iterator=tape(k)
    let node=root,paid=0,total=0
    while(paid<limit){
      const step=iterator.next()
      if(step.done)throw Error('Missing terminal marker')
      const {command,final}=step.value
      const key=JSON.stringify(command)
      if(!node.has(key))node.set(key,new Map())
      else if(reuse)paid--
      node=node.get(key)
      paid++;total++
      if(final){
        const y=iterator.outcome()
        if(y.actions!==total)throw Error('Inconsistent terminal')
        return {paid,total,y}
      }
    }
    return {paid,total}
  }
}
export function schedule(b,order,run){
  const cap=2*b.actions,log=[],best=[]
  let champion=b,spent=0
  if(new Set(order).size!==order.length)throw Error('Duplicate execution')
  for(const k of order){
    if(spent===cap)break
    const {paid,total,y}=run(k,cap-spent)
    if(!Number.isSafeInteger(paid)||paid<0||total<paid||paid+spent>cap)throw Error('Invalid charge')
    spent+=paid
    if(!y&&spent!==cap)throw Error('Missing suffix')
    if(y&&total!==y.actions)throw Error('Premature result')
    const hit=y&&improves(champion,y)
    if(hit){champion=y;best.push(k)}
    log.push({k,paid,total,reason:!y?'cap':hit?'hit':'miss'})
  }
  return {spent,best,log}
}
// For replay only. Older, paid attempts contribute according to their
// similarity in public setup and the already completed reference game.
export function rank(history,context,arms){
  const {players,goal,limited,won,rounds}=context
  const table=new Map(arms.map((k,j)=>[k,{k,j,visits:0,reward:0,cost:0}]))
  for(const row of history){
    const r=row.context
    if(r.won!==won||row.terrain===context.terrain)continue
    const w=Math.exp(-.65*(r.players!==players)-.9*(r.goal!==goal)-.5*(r.limited!==limited)
      -.85*Math.abs(Math.log(rounds/r.rounds)))
    for(const t of row.learn.log){
      const s=table.get(t.k)
      s.visits+=w
      if(t.reason==='hit')s.reward+=w
      s.cost+=w*t.paid/row.actions
    }
  }
  const score=t=>(.5+t.reward)/(3+t.visits)/(.4+(2+t.cost)/(2+t.visits))**.55+.06/Math.sqrt(1+t.visits)
  return [...table.values()].sort((a,b)=>score(b)-score(a)||a.j-b.j).map(t=>t.k)
}
