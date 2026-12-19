// SEARCH labels only. The live heads learn P(win after replacing a loss)
// and P(loss after replacing a win), including ties and timeouts as nonwins.
// Only the scheduler can use the already completed reference as a feature.
import assert from 'node:assert/strict'
import {boost} from './mistvale-evolution-inlet-harbor-pair-forest.mjs'
import {inputs,reference,select,chance,priorities,combine} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {family,search,orders,improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {playback,totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
const eq=assert.deepEqual
const sum=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const arms=t=>Object.keys(t.results).filter(k=>k!=='base').sort()
const fixed=v=>Math.round(v*1e7)/1e7
export const neutral={mode:'compete',margin:.015,risk:0,cost:.4}
export const unchanged={mode:'keep',margin:0,risk:0,cost:0}
export function fit(data,names){
  const raw=data.filter(t=>t.x&&(!names.matrix.length||t.m))
  const prepared=raw.map(t=>({t,x:inputs(names,t.c,t.x,t.m),w:3/t.c.n,b:t.results.base}))
  const baseline=boost(prepared.map(({x,w,b})=>({x,w,y:[+b.win,+b.timeout]})),
    {seed:799,depth:3,rounds:68})
  const groups={}
  for(const [f,ts] of Map.groupBy(prepared,t=>family(t.t.c))){
    const keys=arms(ts[0].t),live=[],search=[]
    for(const {t} of ts)eq(arms(t),keys)
    for(const won of [false,true]){
      const subset=ts.filter(t=>t.b.win===won)
      const rows=subset.map(({t,x,w})=>({x,w,y:keys.flatMap(k=>{
        const a=t.results[k]
        return [+!!(a.win!==won),+a.timeout]
      })}))
      const options={depth:rows.length<180?2:3,seed:317+Number(won),rounds:40,prior:6}
      live.push(boost(rows,options))
      const costs=subset.map(({t,x,w,b})=>({x:x.concat(reference(b)),w,y:keys.flatMap(k=>{
        const a=t.results[k]
        return [+(improves(b,a)&&a.actions<=2*b.actions),Math.min(1,a.actions/(3*b.actions))]
      })}))
      search.push(boost(costs,options))
    }
    groups[f]={arms:keys,live,search}
  }
  return {names,baseline,groups}
}
export function forward(model,control,t){
  const {c,x,m}=t,b=t.results.base
  const incumbent=pick(control.prior,c)
  assert.ok(Object.hasOwn(t.results,incumbent))
  const seen=x&&(!model.names.matrix.length||m)
  const probabilities=seen?chance(model,c,x,m):[]
  const prior=orders(control.old.groups[family(c)],c,b)
  const proposed=seen?priorities(model,c,x,m,b):[]
  return {incumbent,probabilities,prior,proposed}
}
export function decision(pred,rule){
  return select(pred.probabilities,pred.incumbent,rule)
}
export function route(t,pred,weight,control){
  const b=t.results.base
  return search(control.old,t.c,b,t.paths.base,control.rule,playback(t),combine(pred.prior,pred.proposed,weight))
}
export function reliability(data,all){
  const bins=Array.from({length:10},()=>({n:0,expected:0,wins:0}))
  let error=0,base=0,win=0,n=0,expected=0,paired=0,live=0
  for(const [j,{probabilities}] of all.entries()){
    if(!probabilities.length)continue
    const {results}=data[j],b=results.base
    base+=(probabilities[0].win-Number(b.win))**2
    live++
    for(const q of probabilities){
      const y=+results[q.arm].win
      const cell=bins[Math.min(9,Math.floor(q.win*10))]
      cell.n++;cell.expected+=q.win;cell.wins+=y
      win+=y;expected+=q.win;error+=(q.win-y)**2;n++
      if(q.arm!=='base')paired+=(q.win-probabilities[0].win-(y-Number(b.win)))**2
    }
  }
  if(!live)return null
  return {live,n,baseBrier:fixed(base/live),armBrier:fixed(error/n),pairMSE:fixed(paired/(n-live)),
    predicted:fixed(expected/n),actual:fixed(win/n),bins:bins.map(t=>t.n?{n:t.n,forecast:fixed(t.expected/t.n),
      rate:fixed(t.wins/t.n)}:null)}
}
export function tune(model,control,data){
  const preds=data.map(t=>forward(model,control,t))
  const rules=[unchanged]
  for(const margin of [.015,.06,.12])for(const mode of ['compete','veto'])for(const risk of [0,.35]){
    rules.push({mode,margin,risk,cost:.4})
  }
  const players=rules.map(rule=>{
    const pairs=new Map()
    let saved=0,lost=0,time=0,active=0
    for(const [j,t] of data.entries()){
      const p=preds[j],key=decision(p,rule)
      const b=t.results[p.incumbent],y=t.results[key]
      active+=+(key!==p.incumbent)
      saved+=+(!b.win&&y.win);lost+=+(b.win&&!y.win)
      time+=Number(y.timeout)-Number(b.timeout)
      pairs.set(t.i,(pairs.get(t.i)??0)+Number(y.win)-Number(b.win))
    }
    const penalty=.7*Math.sqrt(sum([...pairs.values()],x=>x*x))
    return {rule,saved,lost,time,active,score:fixed(saved-lost-.4*time-.05*lost-penalty)}
  }).sort((a,b)=>b.score-a.score)
  const solvers=[0,.5,1].map(weight=>{
    const outcomes=data.map((t,j)=>route(t,preds[j],weight,control))
    const hit=outcomes.filter(t=>t.hit).length,rescue=outcomes.filter((t,j)=>t.hit&&!data[j].results.base.win).length
    return {weight,hit,rescue,paid:sum(outcomes,t=>t.spent)}
  }).sort((a,b)=>b.hit-a.hit||b.rescue-a.rescue||a.paid-b.paid)
  return {players,solvers,calibration:reliability(data,preds)}
}
export function train(train,cal,specs,control){
  const models={},audit={}
  for(const [k,names] of Object.entries(specs)){
    const value=fit(train,names),r=tune(value,control,cal)
    models[k]={value,rule:r.players[0].rule,weight:r.solvers[0].weight}
    audit[k]=r
  }
  const keys=Object.keys(models)
  const best=(f)=>keys.slice().sort((a,b)=>f(audit[b])-f(audit[a]))[0]
  return {models,audit,player:best(a=>a.players[0].score),planner:best(a=>a.solvers[0].hit)}
}
export function evaluate(trained,control,data){
  const keys=Object.keys(trained.models),predictions={}
  for(const k of keys)predictions[k]=data.map(t=>forward(trained.models[k].value,control,t))
  const rows=data.map((t,j)=>{
    const {i,seat,terrain,c,results,group}=t
    const ref=predictions[keys[0]][j],routes={base:'base',shoal:ref.incumbent}
    const calls={old:route(t,ref,0,control)}
    for(const k of keys){
      const p=predictions[k][j],m=trained.models[k]
      routes[k]=decision(p,neutral)
      routes[k+'Tuned']=decision(p,m.rule)
      calls[k]=route(t,p,1,control)
    }
    routes.auto=routes[trained.player+'Tuned']
    calls.auto=route(t,predictions[trained.planner][j],trained.models[trained.planner].weight,control)
    return {i,seat,terrain,c,group,results,routes,calls}
  })
  return {rows,summary:{...totals(rows),byPlayers:[2,3,4].map(n=>totals(rows.filter(t=>t.c.n===n))),
    calibration:Object.fromEntries(keys.map(k=>[k,reliability(data,predictions[k])]))}}
}
