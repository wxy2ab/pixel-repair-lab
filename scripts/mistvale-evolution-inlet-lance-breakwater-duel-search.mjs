// Offline conditional replay: only earlier maps, the completed incumbent
// and paid suffixes can affect the next attempt. Hidden alternatives are
// behind the capped reader in the same accounting loop as Ferry.
import {actions,gates} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {improve} from './mistvale-evolution-inlet-ferry-learn.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {update} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {modes,step,input,names} from './mistvale-evolution-inlet-lance-breakwater-duel-policy.mjs'
const entries=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const scale=(x,y)=>Math.abs(Math.log((1+x)/(1+y)))
const score=t=>+t.win-.15*(+t.timeout)
const result=(t,k)=>k==='base'?t.b:t.trials[k].y
export function create(x){
  const n=input(x,1).length,w=Array(n).fill(0)
  const head=()=>({w:w.slice(),C:w.map((_,i)=>w.map((_,j)=>i===j?1/(i===0?8:35):0)),count:0})
  return {policy:entries(names,()=>({direct:head(),patient:head()})),data:[],
    credit:entries(modes,()=>({n:0,gain:0,lost:0,time:0}))}
}
export function player(state){
  let pick='base',best=0
  for(const [k,s] of Object.entries(state.credit)){
    const value=s.gain-s.lost-.15*s.time-.5*Math.sqrt(s.gain+s.lost)
    if(value>best){pick=k;best=value}
  }
  return {pick,w:entries(names,a=>entries(['patient','direct'],k=>state.policy[a][k].w.slice()))}
}
export function lock(model,x){
  const picks=entries(modes,k=>entries(gates,r=>step(model.w,x,r,k)))
  const routes=entries(modes,k=>gates.map(r=>picks[k][r]).find(a=>a!=='base')??'base')
  return {picks,routes:{base:'base',...routes,auto:routes[model.pick]??'base'}}
}
export function learn(state,t,plans){
  for(const mode of modes){
    const y=result(t,plans.routes[mode]),s=state.credit[mode]
    s.gain+=+(!t.b.win&&y.win);s.lost+=+(t.b.win&&!y.win);s.time+=+y.timeout- +t.b.timeout;s.n++
  }
  const ys={}
  for(const {name,start} of actions){
    const y=result(t,name),h=state.policy[name],f=input(t.x,start)
    const later=gates.find(r=>r>start&&plans.picks.patient[r]!=='base')
    const wait=later?result(t,plans.picks.patient[later]):t.b
    update(h.direct,f,score(y)-score(t.b),1)
    update(h.patient,f,score(y)-score(wait),1)
    ys[name]=y
  }
  state.data.push({x:t.x[6],b:t.b,ys})
}
function distance(a,b){
  return Math.min(2,scale(a.actions,b.actions))+.6*scale(a.rounds,b.rounds)+.35*scale(a.losses,b.losses)+
    .3*+(a.timeout!==b.timeout)
}
export function choose(past,view,b,paid,room,through,offset,variant){
  const context=['lead','wave','danger','distance','exposed','shield','ranged','cover','slots','visible']
  const open=actions.filter(q=>!paid[q.name])
  const known=Object.keys(paid),condition=variant==='adaptive'
  const candidates=past.map(t=>{
    const d=context.reduce((s,k)=>s+Math.min(1,(t.x[k]-view[k])**2),0)
    let w=(view.city===t.x.city?1:.35)*(b.win===t.b.win?1:.15)*Math.exp(-.45*d-distance(t.b,b))
    if(condition)for(const a of known){
      const alt=paid[a],old=t.ys[a]
      w*=Math.exp(-.65*distance(alt,old))*(alt.win===old.win?1:.3)
    }
    return {w,t}
  })
  const rates=open.map(({name,start})=>{
    let n=0,hit=0,cost=0,done=0
    for(const {w,t} of candidates){
      const y=t.ys[name]
      let z=t.b
      if(condition)for(const a of known)if(strict(z,t.ys[a]))z=t.ys[a]
      const estimate=y.actions*Math.pow(b.actions/t.b.actions,.3)-Math.min(through,offset[start])
      const bill=Math.max(1,estimate)
      const available=Math.min(1,room/bill)**3
      hit+=w*available*(+strict(z,y))
      done+=w*available
      cost+=w*Math.min(room,bill)
      n+=w
    }
    const success=(hit+.32)/(n+2),fraction=(done+1)/(n+2)
    const avg=(cost+Math.min(room,b.actions)*2)/(n+2)
    return {name,value:success*(.7+.3*fraction)/Math.max(1,avg)**.7}
  })
  rates.sort((a,b)=>b.value-a.value)
  return rates[0].name
}
export function replay(history,t,variant,read){
  let room=t.b.actions*2,through=0
  const paid={}
  function* next(){
    while(room>0&&Object.keys(paid).length<actions.length){
      const name=choose(history,t.x[6],t.b,paid,room,through,t.offset,variant)
      yield name
      if(!paid[name])return
    }
  }
  return improve(t.b,t.offset,next(),(name,offset,budget)=>{
    const q=read(name,offset,budget)
    through=Math.max(offset,through)
    room=budget-q.paid
    if(q.y)paid[name]=q.y
    return q
  })
}
