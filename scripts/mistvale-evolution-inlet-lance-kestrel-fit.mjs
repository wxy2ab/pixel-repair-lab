import {keyed,keys,recruit,production,first,initial,deferred,vote,configs} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
export const methods=Object.keys(configs)
const ledger=()=>keyed(methods,()=>({win:0,drop:0,tie:0,paid:0,missing:0}))
const sizes=[2,3,4]
export const create=()=>({early:{},late:{},credit:keyed(sizes,ledger),seen:0})
function select(credit){
  let best=0,pick='hold'
  for(const [a,t] of Object.entries(credit)){
    const margin=t.win-t.drop-.22*t.tie-.38*Math.sqrt(t.win+t.drop)-.018*t.missing
    if(margin>best){best=margin;pick=a}
  }
  return pick
}
export const freeze=s=>({early:s.early,late:s.late,pick:keyed(sizes,n=>select(s.credit[n]))})
export function plans(model,v){
  const {incumbent:b,c,x}=v,anchor=initial(b),fallback=deferred(b)
  if(!x||!c.slots||!first.includes(anchor))throw Error('Bad scene')
  const ks=keys(c,x)
  const starts=keyed(methods,k=>vote(model.early,first,ks,anchor,configs[k][0]))
  // Only the wait path may condition on this R5. Predicted before seeing
  // results, even on a board where the old player favoured production.
  const later=v.now?keys(c,x,v.now):null
  const end=keyed(methods,k=>later?vote(model.late,recruit,later,fallback,configs[k][1]):fallback)
  const choices=keyed(methods,k=>starts[k]==='wait'?end[k]:starts[k])
  choices.auto=choices[model.pick[c.n]]
  return {starts,end,choices}
}
const signal=y=>[+y.win,+y.timeout]
function record(table,bins,values,weight){
  const entries=[]
  for(const [i,a] of values.entries())for(const [j,b] of values.entries()){
    if(!a||!b||i===j)continue
    entries.push([i*3+j,[1,b[0]-a[0],b[1]-a[1],a[0]*(1-b[0])]])
  }
  if(!entries.length)return
  for(const k of bins){
    const row=table[k]??={}
    for(const [i,delta] of entries){
      const u=row[i]??=[0,0,0,0]
      for(let j=0;j<4;j++)u[j]+=weight*delta[j]
    }
  }
}
export function teach(state,v,q,ys,calibrate){
  const {c,x,incumbent}=v
  const b=ys[incumbent]
  if(!b)throw Error('Missing parent')
  if(calibrate)for(const k of methods){
    const u=state.credit[c.n][k],y=ys[q.choices[k]]
    if(!y){u.missing++;continue}
    u.win+=+(!b.win&&y.win);u.drop+=+(b.win&&!y.win)
    u.tie+=+y.timeout- +b.timeout;u.paid++
  }
  const common=recruit.map(a=>ys[a]&&signal(ys[a]))
  const observed=common.filter(Boolean)
  // The shared prefix has three possible continuations. Shrink the
  // value of the precommitted continuation toward their observed mean.
  // Missing observations are never scored as failures.
  const selected=ys[q.end.route]
  const wait=selected?signal(selected).map((x,i)=>.6*x+.4*observed.reduce((s,t)=>s+t[i],0)/observed.length):null
  record(state.early,keys(c,x),[wait,...production.map(a=>ys[a]&&signal(ys[a]))],3/c.n)
  if(v.now)record(state.late,keys(c,x,v.now),common,3/c.n)
  state.seen++
}
