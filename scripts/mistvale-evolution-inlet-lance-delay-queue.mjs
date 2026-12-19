// Offline search queue. For a paid loss, subsequent retries need a win.
// Once a seat wins it can still improve, but untouched seats have priority.
import {better,arms} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {measure} from './mistvale-evolution-inlet-lance-pool.mjs'
export const create=()=>({cells:{},panels:0})
const strata=(n,b,a)=>{
  const w=+b.win,t=Math.min(6,Math.floor(Math.log2(Math.max(1,b.actions/180))))
  return [w+'/'+n,w+'/'+n+'/'+t,w+'/'+n+'/'+t+'/'+a]
}
const boundaries=Array.from({length:24},(_,k)=>Math.round(80*1.22**k))
// Estimate successful, affordable completions and cost from past panels.
// This lookup never receives the command length of a proposed trial.
export function learn(model,inputs,labels){
  for(const {b,incumbent,seat} of inputs){
    for(const a of arms)if(a!==incumbent){
      const y=labels[seat][a]
      if(!y)continue
      const hit=better(b,y)
      for(const key of strata(inputs.length,b,a)){
        const q=model.cells[key]??={n:0,hits:0,cost:0,ends:boundaries.map(()=>0)}
        q.n++;q.hits+=+hit;q.cost+=y.actions
        if(hit)for(let k=0;k<boundaries.length;k++)q.ends[k]+=+(y.actions<=boundaries[k])
      }
    }
  }
  model.panels++
}
export function estimate(model,n,b,a,left){
  let cost=b.actions,hit=.2,fit=1
  const k=boundaries.findIndex(x=>x>=left)
  for(const key of strata(n,b,a)){
    const q=model.cells[key]
    if(!q)continue
    const prior=16
    cost=(q.cost+prior*cost)/(q.n+prior)
    hit=(q.hits+prior*hit)/(q.n+prior)
    fit=((k<0?q.hits:q.ends[k])+prior*fit)/(q.hits+prior)
  }
  return {cost,hit,fit}
}
export function reorder(ranking,hint){
  if(!hint)return ranking
  const out=ranking.slice(),idx=out.flatMap((t,j)=>menu.includes(t.arm)?[j]:[])
  if(idx.length!==2||!idx.some(j=>out[j].arm===hint.trained))throw Error('Bad recruitment pair')
  if(out[idx[0]].arm!==hint.trained){
    const [a,b]=idx
    out[a]=ranking[b];out[b]=ranking[a]
  }
  return out
}
export function run(model,inputs,pay,{rate=1,tail=true}={}){
  const work=inputs.map(t=>({...t,steps:0,next:0,best:t.b,bestArm:t.incumbent}))
  const n=work.length,cap=2*inputs.reduce((s,t)=>s+t.b.actions,0),calls=[]
  let spent=0
  while(spent<cap){
    const left=cap-spent
    let top=-Infinity,selected=null
    for(const t of work){
      const alt=t.ranking[t.next]
      if(!alt)continue
      const {cost,hit,fit}=estimate(model,n,t.b,alt.arm,left)
      const prior=Math.max(.01,Math.min(.95,alt.value))
      const utility=(.5*prior+.5*hit)*(t.b.win?1:1.15)
      const fitWeight=tail?fit:1
      const value=utility*fitWeight/((1+t.next)**.65*cost**rate)
      const priority=value-(t.steps?2:0)
      if(priority>top){top=priority;selected=t}
    }
    if(!selected)break
    const {seat}=selected,{arm}=selected.ranking[selected.next++]
    const y=pay(seat,arm,left)
    if(!y){spent+=left;calls.push({seat,arm,paid:left,complete:false});break}
    if(!Number.isSafeInteger(y.actions)||y.actions<1||y.actions>left)throw Error('Bad command bill')
    const improved=better(selected.best,y)
    if(improved){selected.best=y;selected.bestArm=arm;selected.steps++}
    spent+=y.actions
    calls.push({seat,arm,paid:y.actions,complete:true,improved})
  }
  const rows=work.map(({seat,b,best,bestArm,steps})=>({seat,b,best,bestArm,steps}))
  return {...measure(rows),cap,spent,calls,rows}
}
