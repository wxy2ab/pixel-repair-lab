// Read post-hoc comparisons only after a fold is sealed. The ranker never
// imports this file. A failed branch and an unselected seat both stay visible.
import assert from 'node:assert/strict'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {all,family,groups,methods,ceiling} from './mistvale-evolution-delta-rank-policy.mjs'

export const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
export const grouped=(xs,f,calc)=>Object.fromEntries([...Map.groupBy(xs,f)].map(([k,g])=>[k,calc(g)]))
export const anchor=t=>t.record.byArm.base
const choice=(t,m,n)=>t.paths[m].stats[n]
const result=(t,m,n)=>t.record.byArm[choice(t,m,n).best]
const split=rows=>({n:rows.length,won:sum(rows,t=>anchor(t).win),timeout:sum(rows,t=>anchor(t).timeout)})
const attrs=['steps','improved','rescued','preserved','refined','repeated','won','rounds','losses',
  'same','switched','paid','unique','duplicates','wonTrials','timeouts','trialActions']
function subtotal(rows,m,n){
  const table=Object.fromEntries(attrs.map(k=>[k,sum(rows,t=>choice(t,m,n)[k])]))
  const all=rows.map(t=>choice(t,m,n))
  const levels=Array.from({length:n+1},(_,j)=>sum(all,t=>t.steps===j))
  assert.equal(sum(levels,t=>t),rows.length)
  assert.equal(table.improved,table.rescued+table.preserved)
  assert.equal(table.repeated,table.same+table.switched)
  assert.equal(table.paid,table.duplicates+table.unique)
  assert.equal(table.steps,table.refined+table.rescued)
  return {n:rows.length,...table,levels}
}
export function benchmark(rows){
  const won=rows.filter(t=>anchor(t).win),lost=rows.filter(t=>!anchor(t).win)
  const base=split(rows)
  const per=Object.fromEntries(methods.map(m=>[m,Object.fromEntries([3,6].map(n=>{
    const all=subtotal(rows,m,n)
    return [n,{...all,originalWin:subtotal(won,m,n),originalLoss:subtotal(lost,m,n)}]
  }))]))
  return {base,per}
}
export function envelope(rows){
  const report=xs=>{
    const count=f=>sum(xs,f)
    const base=split(xs)
    const aggregate=a=>{
      const cut=f=>count(t=>f(t.ceilings[a]))
      const trials=cut(c=>c.trials),wins=cut(c=>c.wins),distinct=cut(c=>c.distinct)
      return {trials,wins,failures:trials-wins,distinct,duplicates:trials-distinct,
        distinctWins:cut(c=>c.distinctWins),distinctFailures:cut(c=>c.distinct-c.distinctWins),
        better:cut(c=>c.improved),rescued:cut(c=>c.rescued),repeated:cut(c=>c.repeated),
        seatsWon:base.won+cut(c=>c.rescued),seatsNeverWon:base.n-base.won-cut(c=>c.rescued)}
    }
    return {base,bay:aggregate('bay'),delta:aggregate('delta'),all:aggregate('all'),
      timeoutTrials:count(t=>sum(all,a=>t.record.byArm[a].timeout)),
      bayOnly:count(t=>t.ceilings.bay.improved&&!t.ceilings.delta.improved),
      deltaOnly:count(t=>t.ceilings.delta.improved&&!t.ceilings.bay.improved)}
  }
  const families=Object.fromEntries(Object.entries(groups).map(([f,arms])=>{
    const records=rows.map(t=>({base:anchor(t),...ceiling(t.record.byArm,arms)}))
    return [f,{wins:sum(records,t=>t.wins),distinct:sum(records,t=>t.distinct),wonSeats:sum(records,t=>t.wins>0),
      duplicates:sum(records,t=>t.trials-t.distinct),better:sum(records,t=>t.improved),rescued:sum(records,t=>t.rescued),
      repeated:sum(records,t=>t.repeated),uniqueFirst:sum(records,t=>t.solutions.includes(arms[0])),
      siblingsAdded:sum(records,t=>t.improved&&!t.solutions.includes(arms[0])),
      frequency:[0,1,2,3].map(k=>sum(records,t=>t.wins===k))}]
  }))
  return {full:report(rows),originalWin:report(rows.filter(t=>anchor(t).win)),
    originalLoss:report(rows.filter(t=>!anchor(t).win)),families}
}

export function maps(rows){
  const boards=[...Map.groupBy(rows,t=>t.i).values()]
  for(const b of boards)assert.equal(b.length,b[0].players)
  const missing=boards.filter(g=>g.every(t=>!anchor(t).win))
  const ids=xs=>xs.map(g=>g[0].i)
  const all=ids(missing.filter(g=>g.some(t=>t.ceilings.all.rescued)))
  const results=rows.every(t=>Object.keys(t.paths).length)?Object.fromEntries(methods.map(m=>[m,
    Object.fromEntries([3,6].map(n=>[n,ids(missing.filter(g=>g.some(t=>choice(t,m,n).rescued)))]))])):null
  return {n:boards.length,missing:ids(missing),solved:all,
    unsolved:ids(missing.filter(g=>!all.includes(g[0].i))),results}
}
function first(t){
  const event=t.record.byArm[t.paths.rank18.path[0].arm]
  return {family:family[event.arm],signal:event.signal,
    response:improved(anchor(t),event)?'better':event.win?'wonButNotBetter':'notWon'}
}
export function retry(rows){
  const describe=g=>{
    const count=f=>sum(g,f)
    const after=m=>t=>sum(choice(t,m,3).attempts.slice(1),a=>a.better)
    const hold=after('hold18'),change=after('switch18')
    return {...split(g),same:count(t=>hold(t)>0),switched:count(t=>change(t)>0),
      sameOnly:count(t=>hold(t)>0&&!change(t)),switchedOnly:count(t=>change(t)>0&&!hold(t)),
      neither:count(t=>!hold(t)&&!change(t)),both:count(t=>hold(t)>0&&change(t)>0),
      sameSteps:count(hold),switchedSteps:count(change)}
  }
  const index=f=>grouped(rows,t=>f(first(t),t),describe)
  return {all:describe(rows),response:index(e=>e.response),family:index(e=>e.family),signal:index(e=>e.signal),
    crossed:index((e,t)=>(anchor(t).win?'won':'lost')+'-'+e.response),
    failed:grouped(rows.filter(t=>first(t).response==='notWon'),t=>first(t).signal,describe)}
}

const pairs=[['rank18','adaptive'],['rank18','rank12'],['rank18','static18'],['switch18','hold18']]
// Paired percentile intervals, resampling complete maps within player
// strata. Conditional rates use the resampled subpopulation size.
export function compare(rows,draws=10000){
  const strata=[...Map.groupBy(rows,t=>t.players).values()].map(g=>[...Map.groupBy(g,t=>t.i).values()])
  const metrics=[['improved',null],['rescued',false],['preserved',true],['repeated',null]]
  function contrast(a,b,n){
    const outcomes=t=>[choice(t,a,n),choice(t,b,n)]
    const v=t=>metrics.flatMap(([k,known])=>{
      const [x,y]=outcomes(t)
      return [x[k]-y[k],Number(known===null||anchor(t).win===known)]
    })
    const vector=xs=>{
      const value=Array(metrics.length*2).fill(0)
      for(const t of xs)v(t).forEach((p,k)=>value[k]+=p)
      return value
    }
    const blocks=strata.map(g=>g.map(vector)),values=metrics.map(()=>[])
    let state=20561
    for(let draw=0;draw<draws;draw++){
      const z=Array(metrics.length*2).fill(0)
      for(const maps of blocks)for(let k=0;k<maps.length;k++){
        state=(Math.imul(state,1664525)+1013904223)>>>0
        const block=maps[Math.floor(state*maps.length/4294967296)]
        for(let j=0;j<z.length;j++)z[j]+=block[j]
      }
      for(let i=0;i<metrics.length;i++)if(z[i*2+1])values[i].push(100*z[i*2]/z[i*2+1])
    }
    const total=vector(rows)
    const stats=Object.fromEntries(metrics.map(([metric],i)=>{
      const d=total[2*i+1],net=total[2*i]
      const arr=values[i].sort((a,b)=>a-b)
      const gain=sum(rows,t=>choice(t,a,n)[metric]>choice(t,b,n)[metric])
      return [metric,{n:d,gain,lost:gain-net,net,pp:d?100*net/d:null,
        ci95:arr.length?[arr[Math.floor(arr.length*.025)],arr[Math.ceil(arr.length*.975)-1]]:null}]
    }))
    const better=(x,y)=>sum(rows,t=>improved(result(t,y,n),result(t,x,n)))
    return {...stats,better:better(a,b),worse:better(b,a)}
  }
  return {draws,pairs:Object.fromEntries(pairs.map(([a,b])=>[a+'-'+b,
    Object.fromEntries([3,6].map(n=>[n,contrast(a,b,n)]))]))}
}
