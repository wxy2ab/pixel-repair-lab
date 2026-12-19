// Whole, feasible prefixes rather than single-edit rewards. The first
// local trial is shared. L resumes its unchanged local chain. R starts the
// planned resource program from the root. T plays the independent tactical
// patch from the same root. Neither independent rollout mutates the L branch.
import assert from 'node:assert/strict'

export const menus=Object.freeze([
  'LLLL','LLLR','LLRL','LRLL','LLLT','LLTL','LTLL',
  'LLRT','LLTR','LRLT','LRTL','LTLR','LTRL'])
export const hyper=Object.freeze({threshold:.01,earlier:.06,work:.04})
// A large penalty leaves a two-level prior (economic program vs supplies).
// Choose the amount of contextual correction only on the training window.
export const penalties=Object.freeze([1e7,1200,120,12])
const cap=x=>Math.min(1,Math.max(-1,x))

// Inputs only known after paying for the common opening and one local
// experiment. No seed, map index, terminal result of a new arm, or stage.
export function features(p){
  const {root:r,first:a,program:e,experiment:t}=p
  assert.ok(a&&r.actions>0)
  const turns=Math.max(1,r.turns),economic=Number(e.wind===undefined)
  const v=[
    1,economic,...['scout','position','screen','field'].map(x=>Number(x===t.family)),
    p.sides-3,Number(p.mode==='city'),Number(p.victory==='leaders'),Number(p.fog==='all'),
    Number(p.limit===1),p.size-3,Number(r.timeout),r.score,
    cap((turns-20)/15),cap((r.rounds-turns)/10),cap(r.attacks/turns-2),
    cap(r.recruit/turns),cap(r.town/turns-1),cap(r.hired/3),
    cap(r.supply/turns),cap((r.moves/turns-5)/3),cap(r.skills/turns),
    Number(a.kind==='strategy'),Number(a.kind==='assist'),Number(a.changed),
    a.round/Math.max(1,r.rounds),cap(a.gain*3),cap((a.turns-turns)/12),
    cap(a.cost/r.actions-1),cap(Math.log2(1+r.actions/600)-1),
    cap((e.mentor??0)/6),cap((e.hires??0)/15),cap((e.limit??0)/28),cap((e.speed??0)/14),
    economic*Number(p.mode==='city'),economic*(p.sides-3),economic*Number(p.limit===1)]
  assert.ok(v.every(Number.isFinite))
  return v
}
export function simulate(record,order){
  assert.ok(menus.includes(order))
  const {base,chain}=record
  const ceiling=Math.ceil(base.cost*4*.75)
  const result={ceiling,spent:0,used:0,tries:0,overflow:false,win:base.win,by:null,hash:base.hash}
  if(base.win)return result
  let cursor=0
  for(const token of order){
    const local=token==='L'
    const t=local?chain[cursor++]:token==='R'?record.economy:record.tactic
    if(local&&!t)continue
    assert.ok(Number.isSafeInteger(t.cost)&&t.cost>0)
    result.tries++
    result.spent+=t.cost
    if(result.spent>ceiling){result.overflow=true;break}
    result.used=result.spent
    if(t.win&&(!local||t.accepted)){
      result.hash=t.hash
      result.win=true
      result.by=token
      break
    }
  }
  return result
}
export function value(t){
  return (t.win?1+hyper.earlier*(4-t.tries):0)-hyper.work*Math.min(2,t.spent/t.ceiling)
}
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
function ridge(x,y,penalty){
  const n=x[0].length,m=y[0].length
  const rows=Array.from({length:n},(_,i)=>{
    const z=new Float64Array(n+m)
    z[i]=i===0?.001:i===1?1:penalty
    return z
  })
  for(const [index,t]of x.entries()){
    const u=y[index]
    for(let i=0;i<n;i++){
      if(!t[i])continue
      for(let j=0;j<n;j++)rows[i][j]+=t[i]*t[j]
      for(let k=0;k<m;k++)rows[i][n+k]+=t[i]*u[k]
    }
  }
  for(let i=0;i<n;i++){
    const pivot=rows[i][i]
    assert.ok(pivot>0)
    for(let j=i;j<n+m;j++)rows[i][j]/=pivot
    for(let r=0;r<n;r++)if(r!==i){
      const f=rows[r][i]
      if(f)for(let j=i;j<n+m;j++)rows[r][j]-=f*rows[i][j]
    }
  }
  return Array.from({length:m},(_,k)=>rows.map(row=>row[n+k]))
}
export function movable(t){
  return !t.base.win&&!!t.prefix.first&&!t.chain[0].win&&t.chain[0].cost<=3*t.base.cost
}
export function fit(rows,penalty=penalties[0]){
  assert.ok(penalties.includes(penalty))
  const x=[],y=[]
  for(const t of rows){
    if(!movable(t))continue
    x.push(features(t.prefix))
    const scores=menus.map(order=>value(simulate(t,order)))
    y.push(scores.map(s=>s-scores[0]))
  }
  assert.ok(x.length>0)
  const weights=ridge(x,y,penalty),means=menus.map((_,i)=>y.reduce((s,r)=>s+r[i],0)/x.length)
  const reference=menus[means.indexOf(Math.max(...means))]
  return {samples:x.length,weights,means,reference,penalty}
}
export function rank(model,prefix){
  const x=features(prefix)
  assert.equal(model.weights.length,menus.length)
  return menus.map((order,i)=>{
    const w=model.weights[i]
    assert.equal(x.length,w.length)
    const score=dot(w,x)
    return {order,score,merit:score-(i?hyper.threshold:0)}
  }).sort((a,b)=>b.merit-a.merit)
}
export function order(model,prefix){
  if(!prefix.first||prefix.first.cost>3*prefix.root.actions)return menus[0]
  return rank(model,prefix)[0].order
}
