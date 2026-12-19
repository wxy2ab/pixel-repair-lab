import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {keys,pick} from './mistvale-evolution-inlet-lance-osprey-match.mjs'
export function select(table,offers){
  const times=[...new Set(offers.map(p=>p.i))].sort((a,b)=>a-b)
  for(const i of times){
    const q=pick(table,offers.filter(p=>p.i===i))
    if(q)return q.k
  }
  return 'keep'
}
export function fresh(){
  return {table:{},bid:{},count:0,balance:0,spent:0,total:0}
}
function contexts(b,f){
  return keys(f).map(k=>Number(b.win)+'/'+k)
}
export function schedule(state,rows,sorted){
  const q=[]
  for(const {seat,b,offers} of rows)for(const {k,f,i} of offers){
    const group=contexts(b,f)
    const score=group.reduce((s,z)=>{
      const v=state.bid[z]
      return s+(.5+(v?.hits??0))/(2+(v?.cost??0))
    },0)/group.length
    q.push({seat,k,i,f,priority:score})
  }
  if(sorted)q.sort((a,b)=>b.priority-a.priority)
  return q
}
// Simulate all three schemes on identical full archives. No counterfactual
// outcome is consumed until paid through its final action, including timeouts.
// A pool receives only a completed earlier budget and the current credits.
export function step(state,rows,scheme,factor=2){
  if(!Number.isFinite(factor)||factor<=0||factor>2)throw Error('Invalid search credit')
  if(!['seat','pooled','ranked'].includes(scheme))throw Error('Unknown budget')
  const choices=rows.map(t=>select(state.table,t.offers))
  const queue=schedule(state,rows,scheme==='ranked')
  const caps=rows.map(t=>Math.floor(factor*t.b.actions))
  const credit=caps.reduce((s,t)=>s+t,0)
  const single=scheme==='seat'
  state.total+=credit
  state.balance+=credit
  const best=rows.map(t=>t.b)
  const receipts=[]
  for(const p of queue){
    const {seat,k}=p
    const {b,ys}=rows[seat]
    const cap=single?caps[seat]:state.balance
    if(!cap)continue
    const y=ys[k],cost=Math.min(cap,y.actions),complete=cost===y.actions
    if(single)caps[seat]-=cost
    state.spent+=cost;state.balance-=cost
    const good=complete&&strict(b,y),better=complete&&strict(best[seat],y)
    if(better)best[seat]=y
    receipts.push({seat,k,cost,complete,good,better})
  }
  if(single)state.balance=0
  for(const {seat,k,cost,complete,good} of receipts){
    const {b,ys,offers}=rows[seat],f=offers.find(t=>t.k===k).f
    for(const id of contexts(b,f)){
      const v=state.bid[id]??={hits:0,cost:0}
      v.cost+=cost/b.actions;v.hits+=+good
    }
    if(!complete)continue
    const y=ys[k],diff=+y.win- +b.win
    for(const id of keys(f)){
      const v=state.table[id]??={n:0,delta:0,flips:0}
      v.n++;v.delta+=diff;v.flips+=Math.abs(diff)
    }
  }
  state.count++
  return {choices,queue,credit,receipts,best}
}
