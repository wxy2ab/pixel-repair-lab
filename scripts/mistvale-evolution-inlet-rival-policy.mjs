// Fit the effect of choosing A over B on the SAME opening. The attack
// probability is a feature, not a reward. Never discard a losing switch.
import assert from 'node:assert/strict'
import {methods,ranking,decision} from './mistvale-evolution-inlet-rival-route.mjs'
const zero=()=>Array(20).fill(0)
const value=y=>+y.win+(y.win?.1/(1+y.rounds/12)+.05/(1+y.losses):0)
export function trainGain(maps,weights){
  const grad=zero(),H=grad.map(zero)
  for(const m of maps){
    for(const {seat,choices,ys} of m.rows){
      assert.equal(ys.length,choices.length)
      const {x}=ranking({...weights,gain:zero()},m.n,seat,choices)
      const weight=2/(m.rows.length*x.length*(x.length-1))
      for(let a=1;a<x.length;a++)for(let b=0;b<a;b++){
        const gap=value(ys[a])-value(ys[b])
        const diff=x[a].map((v,j)=>v-x[b][j])
        for(const [j,d] of diff.entries()){
          grad[j]+=weight*d*gap
          for(const [k,e] of diff.entries())H[j][k]+=weight*d*e
        }
      }
    }
  }
  // Cyclic coordinate descent on the positive-definite ridge objective.
  const w=zero()
  for(let pass=0;pass<80;pass++)for(let j=0;j<w.length;j++){
    const error=grad[j]-H[j].reduce((s,a,k)=>s+a*w[k],0)-3*w[j]
    w[j]+=error/(3+H[j][j])
  }
  return w.map(v=>+v.toFixed(8))
}
export function predictPage(model,n,frames){
  return frames.map(({seat,choices})=>({seat,...decision(model,n,seat,choices)}))
}
function measure(ys,order){
  const ref=ys[0],y=ys[order[0]]
  const hit=order.findIndex(k=>ys[k].win)
  return {wins:+y.win,saved:+(y.win&&!ref.win),lost:+(!y.win&&ref.win),
    swap:+!!order[0],two:+(hit>=0&&hit<2),tries:hit<0?ys.length:hit+1,
    timeout:+y.timeout,improved:+(ref.win&&y.win&&y.rounds<=ref.rounds&&y.losses<=ref.losses&&
      (y.rounds<ref.rounds||y.losses<ref.losses))}
}
export function evaluate(page,decisions){
  const options=[...methods,'live','search']
  const scores=Object.fromEntries(options.map(t=>[t,{}]))
  const add=(b,q)=>{for(const [k,x] of Object.entries(q))b[k]=(b[k]??0)+x}
  assert.deepEqual(page.rows.map(t=>t.seat),decisions.map(t=>t.seat))
  const best=[]
  for(const [i,{seat,ys,links}] of page.rows.entries()){
    const {list,rank,search}=decisions[i]
    for(const t of options){
      const order=t==='live'?[rank,...list.original.filter(v=>v!==rank)]:t==='search'?search:list[t]
      assert.deepEqual([...order].sort(),ys.map((_,i)=>i))
      add(scores[t],measure(ys,order))
    }
    const front=ys.map((y,k)=>({y,k,link:links[k]})).filter(a=>a.y.win&&!ys.some(b=>b.win&&
      b.rounds<=a.y.rounds&&b.losses<=a.y.losses&&(b.rounds<a.y.rounds||b.losses<a.y.losses)))
    best.push({seat,front})
  }
  return {n:page.n,seats:page.rows.length,base:page.rows.filter(t=>t.base.win).length,
    solved:best.filter(t=>t.front.length).length,best,scores}
}
export function prepare(history,n,weights){
  const prior=history.filter(t=>t.page.n===n).slice(-48)
  const gain=trainGain(prior.map(t=>t.page),weights)
  let live='original',search='original',top=0,eff=0
  for(const k of methods.slice(1)){
    let better=0,net=0,budget=0,delay=0
    for(const {result:{scores:q}} of prior){
      const y=q[k],ref=q.original,d=y.wins-ref.wins
      net+=d
      better+=Math.sign(d)
      delay+=y.timeout-ref.timeout
      budget+=ref.tries-y.tries
    }
    // A proposal needs independent gains on multiple later whole maps.
    // Search may adopt a cheaper schedule without changing the live move.
    if(net>=2&&better>=2&&delay<=0&&net>top){top=net;live=k}
    if(budget>=2&&budget>eff){eff=budget;search=k}
  }
  return {...weights,gain,live,search}
}
export function summary(history){
  const s={maps:history.length,seats:0,base:0,solved:0,scores:{}}
  for(const {result:r} of history){
    for(const k of ['seats','base','solved'])s[k]+=r[k]
    for(const [name,q] of Object.entries(r.scores)){
      const b=s.scores[name]??={}
      for(const [k,v] of Object.entries(q))b[k]=(b[k]??0)+v
    }
  }
  return s
}
