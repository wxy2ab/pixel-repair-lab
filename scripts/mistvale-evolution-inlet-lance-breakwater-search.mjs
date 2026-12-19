// A contextual optimizer for known SEARCH defeats. Never export its
// failure-conditioned weights as a live player.
import assert from 'node:assert/strict'
import {menu,family,input,dot} from './mistvale-evolution-inlet-lance-breakwater-policy.mjs'
import {update,better} from './mistvale-evolution-inlet-lance-market-learn.mjs'

export function create(dim){
  const zeros=()=>Array(dim).fill(0)
  const head=()=>({w:zeros(),C:zeros().map((_,i)=>zeros().map((_,j)=>i===j?1/(i?55:9):0)),count:0})
  const layer=()=>Object.fromEntries(menu.map(a=>[a,head()]))
  return {rescue:layer(),polish:layer(),dry:0,explored:0}
}
export function rank(state,r,tried,win){
  const x=input(r.view,r.arm),seen=new Set(tried.map(family))
  const repeat=seen.size<3&&!win
  const explore=state.dry>=4
  const head=win?state.polish:state.rescue
  const rows=menu.filter(a=>!tried.includes(a)).map(a=>{
    const h=head[a],rad=Math.sqrt(Math.max(0,dot(x,h.C.map(row=>dot(row,x)))))
    const mu=dot(h.w,x)
    const prior=(a==='wing'&&r.n===2?-.07:0)+(a==='stride'&&r.view.c.goal==='leaders'?.04:0)
    const score=mu+prior+(explore?.55:.14)*rad+.15/Math.sqrt(h.count+1)
    return {a,mu,rad,score,count:h.count,repeat:repeat&&seen.has(family(a))}
  })
  rows.sort((a,b)=>Number(a.repeat)-Number(b.repeat)||b.score-a.score)
  if(!rows.length)throw Error('No untried action')
  return {arm:rows[0].a,explore,rows}
}
export function reward(state,r,order,b,y){
  assert.equal(typeof y.win,'boolean')
  const hit=better(b,y)
  const h=(b.win?state.polish:state.rescue)[order.arm]
  update(h,input(r.view,r.arm),+hit,1)
  if(order.explore)state.explored++
  state.dry=hit?0:state.dry+1
  return hit
}
// Visit each seat once before another pass through its block. Balance by
// rules and player count. Shorter archived matches go first within a cell.
export function queue(rows){
  const bucket=Map.groupBy(rows,t=>t.n+'/'+t.view.c.goal)
  const todo=[...bucket.keys()].sort().map(k=>bucket.get(k).sort((a,b)=>a.b.actions-b.b.actions||a.i-b.i||a.seat-b.seat))
  const out=[]
  while(todo.some(t=>t.length))for(const group of todo)if(group.length)out.push(group.shift())
  return out
}
export function schedule(n){
  const jobs=[]
  const block=12
  for(let i=0;i<n;i+=block){
    for(let p=0;p<2;p++)for(let k=i;k<Math.min(i+block,n);k++)jobs.push({k,p})
  }
  for(let p=2;p<menu.length;p++)for(let k=0;k<n;k++)jobs.push({k,p})
  return jobs
}
