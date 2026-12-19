// A game policy and a replay optimizer have different information.
// The game policy never sees b, later observations, action counts or outcomes.
import {actions,gates,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {position} from './mistvale-evolution-inlet-ferry-position.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'

const arms=Object.fromEntries(gates.map(r=>[r,actions.filter(q=>q.start===r)]))
const names=actions.map(t=>t.name)
const sum=(ts,f)=>ts.reduce((n,t)=>n+f(t),0)
const value=y=>Number(y.win)-.15*Number(y.timeout)
const outcome=(t,k)=>k==='base'?t.b:t.trials[k].y
function kernel(x,z,local){
  if(x.city!==z.city)return 0
  if(!local)return 1
  let d=0
  for(const key of Object.keys(x)){
    const weight=['lead','reach','stock','advantage','visible','second','exposed'].includes(key)?2:1
    d+=weight*Math.min(1,(x[key]-z[key])**2)
  }
  return .075+.925*Math.exp(-d/3)
}
// At each decision, compare acting now to what the older policy actually
// would have chosen when waiting. Never compare to the best future outcome.
export function examples(t,past){
  const play={},search={}
  for(const {name,start} of actions){
    const y=t.trials[name].y
    const next=gates.find(r=>r>start&&past.picks.timing[r]!=='base')
    const wait=next?past.picks.timing[next]:'base'
    play[name]=[value(y)-value(t.b),value(y)-value(outcome(t,wait))]
    search[name]={hit:+strict(t.b,y),cost:y.actions/t.b.actions}
  }
  return {x:t.x,win:t.b.win,play,search}
}
export function decide(model,x,round,rule){
  if(!x||rule==='base')return 'base'
  const local=rule!=='table'
  let winner='base',best=0
  const weights=model.rows.map(t=>kernel(x,t.x[round],local))
  const total=sum(weights,w=>w)
  if(total<1)return winner
  for(const {name} of arms[round]){
    const score=t=>t.play[name][rule==='timing'?1:0]
    let delta=0,spread=0
    for(const [i,t] of model.rows.entries()){
      const signed=weights[i]*score(t)
      delta+=signed
      spread+=signed*signed
    }
    // Soft penalty for changes supported by only one lucky battle.
    const val=(delta-.48*Math.sqrt(spread)-.25)/(2+total)
    if(val>best){best=val;winner=name}
  }
  return winner
}
export function player(model,rule=model.gate.player){
  return (M,ctx,base,record)=>{
    let selected
    return v=>{
      if(!selected&&rule!=='base'&&gates.includes(v.round)&&v.config.sides===2&&v.config.victory==='leaders'){
        const name=decide(model,position(M,v),v.round,rule)
        if(name!=='base')selected=execute(actions.find(t=>t.name===name))(M,ctx,base,record)
      }
      return (selected??base)(v)
    }
  }
}
// Here the reference game is complete. Its outcome can be used by the
// search orderer to distinguish first wins from polishing an existing win.
function rank(model,x,b,local){
  const scored=actions.map(({name,start})=>{
    let n=0,h=0,c=0
    for(const t of model.rows){
      const w=kernel(x[start],t.x[start],local)*(t.win===b.win?1:.2)
      const q=t.search[name]
      n+=w;h+=w*q.hit;c+=w*Math.min(2,q.cost)
    }
    return {name,score:(h+.35)/(.4*n+.6*c+2)}
  })
  return scored.sort((a,b)=>b.score-a.score).map(t=>t.name)
}
export const rules=['base','table','local','timing']
export const planners=['fixed','table','local']
export function predict(model,x,b){
  const picks={},routes={}
  for(const rule of rules){
    picks[rule]=Object.fromEntries(gates.map(r=>[r,decide(model,x[r],r,rule)]))
    routes[rule]=gates.map(r=>picks[rule][r]).find(k=>k!=='base')??'base'
  }
  routes.auto=routes[model.gate.player]
  const orders={fixed:names,table:rank(model,x,b,false),local:rank(model,x,b,true)}
  orders.auto=orders[model.gate.search]
  return {picks,routes,orders}
}
// Charge the longest prefix actually needed, once. A from-start alternative
// pays every command. The reader cannot return the result past the cutoff.
export function improve(b,offset,order,read){
  const cap=2*b.actions,log=[],best=[]
  let champion=b,spent=0,through=0
  for(const name of order){
    if(spent>=cap)break
    const {start}=actions.find(t=>t.name===name)
    const cut=start===1?0:offset[start]
    const prefix=Math.min(cap-spent,Math.max(0,cut-through))
    spent+=prefix
    through+=prefix
    const room=cap-spent
    const {paid,y}=room?read(name,cut,room):{paid:0}
    if(!Number.isSafeInteger(paid)||paid<0||paid>room||
      (y?paid<=0||y.actions!==paid+cut:paid!==room))throw Error('Invalid replay cost')
    spent+=paid
    if(!y){log.push({name,prefix,paid,status:'cap'});break}
    const hit=strict(champion,y)
    if(hit){champion=y;best.push(name)}
    log.push({name,prefix,paid,status:hit?'hit':'miss'})
  }
  return {spent,best,log}
}
export function assess(t,pred){
  const results={},runs={}
  for(const [k,a] of Object.entries(pred.routes))results[k]=outcome(t,a)
  for(const [k,q] of Object.entries(pred.orders)){
    runs[k]=improve(t.b,t.offset,q,(name,offset,room)=>{
      const y=t.trials[name].y,paid=y.actions-offset
      return paid>room?{paid:room}:{paid,y}
    })
  }
  return {i:t.i,seat:t.seat,city:t.x[1].city,results,runs}
}
export function report(rows){
  const players={},search={}
  for(const k of [...rules,'auto']){
    const swing=t=>+t.results[k].win-Number(t.results.base.win)
    const saved=sum(rows,t=>+(swing(t)>0)),lost=sum(rows,t=>+(swing(t)<0))
    const paired=Array.from(Map.groupBy(rows,t=>t.i).values(),a=>sum(a,swing))
    players[k]={wins:sum(rows,t=>+t.results[k].win),timeouts:sum(rows,t=>+t.results[k].timeout),
      saved,lost,score:saved-lost-.12*lost-.7*Math.sqrt(sum(paired,d=>d*d))}
  }
  for(const k of [...planners,'auto']){
    const hit=t=>t.runs[k].best.length
    search[k]={hits:sum(rows,t=>+(hit(t)>0)),rescued:sum(rows,t=>+(!t.results.base.win&&!!hit(t))),
      again:sum(rows,t=>Math.max(0,hit(t)-1)),spent:sum(rows,t=>t.runs[k].spent)}
  }
  return {n:rows.length,budget:2*sum(rows,t=>t.results.base.actions),players,search}
}
export function train(history,city){
  const sample=history.filter(t=>t.city===city),recent=sample.slice(-36)
  const {players,search}=report(recent)
  const eligible=recent.length>=8
  const a=rules.slice().sort((a,b)=>players[b].score-players[a].score)[0]
  const s=planners.slice().sort((a,b)=>search[b].hits-search[a].hits||
    search[b].rescued-search[a].rescued||search[b].again-search[a].again||search[a].spent-search[b].spent)[0]
  const stalled=eligible&&a==='base'
  // A failed player falls back to the incumbent and fits a shorter window.
  // The searcher keeps trying alternatives even when the player abstains.
  const gate={player:eligible?a:'base',search:eligible?s:'fixed',stalled}
  return {gate,rows:(stalled?sample.slice(-20):sample).map(t=>t.training)}
}
