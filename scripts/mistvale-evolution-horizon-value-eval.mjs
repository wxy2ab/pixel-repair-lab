// The model, all references, validation blocks and windows are fixed
// independently from the outcome comparisons below. Never call an AI.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,readData,steps} from './mistvale-evolution-horizon-value-data.mjs'
import {frozen} from './mistvale-evolution-horizon-value-fit.mjs'
import {value} from './mistvale-evolution-horizon-value-model.mjs'

const revision=version([import.meta.url,...['data','model','fit'].map(t=>'mistvale-evolution-horizon-value-'+t+'.mjs')])
const mean=xs=>xs.length?xs.reduce((s,t)=>s+t,0)/xs.length:null
const count=(a,f)=>a.filter(f).length
const fields=['random','score','ownHP','ownPower','powerLead','leader','fire','reserve','point','pair','value']
const map=(names,f)=>Object.fromEntries(names.map(t=>[t,f(t)]))
const clocks=['split','contact','early']
const draws=5000

// A known terminal outranks any unfinished score (or trails all if lost).
// The value function itself is only called on an actual public observation.
export function predictions(frame,model){
  if(Object.hasOwn(frame,'resolved')){
    assert.equal(typeof frame.resolved,'boolean')
    return map(fields,()=>frame.resolved?Infinity:-Infinity)
  }
  const x=frame.x
  const leader=x.lordHealth+Math.min(1,x.lordAttack)-Math.min(1,x.lordReachRisk/3)-
    Math.min(1,x.lordDamage/Math.max(1,x.lordHp))
  const stats={random:0,score:x.score,ownHP:x.hp,ownPower:x.power,powerLead:x.powerLead,leader,
    fire:x.readyDamage-x.hostileDamage,reserve:x.gold+3*x.income,
    point:value(model.point,x),pair:value(model.pair,x),value:value(model.model,x)}
  assert.ok(fields.every(k=>Number.isFinite(stats[k])))
  return stats
}
function cached(model){
  const cache=new WeakMap()
  return frame=>{
    if(!cache.has(frame))cache.set(frame,predictions(frame,model))
    return cache.get(frame)
  }
}
export function credit(a,b,winA){
  return a===b?.5:+((a>b)===winA)
}
// Candidate order cannot break ties. Retention is the exact probability
// of keeping at least one winner when a tie straddles the pruning boundary.
export function retained(scores,wins,k){
  assert.ok(k>0&&k<=scores.length&&scores.length===wins.length)
  const threshold=scores.toSorted((a,b)=>a===b?0:a>b?-1:1)[k-1]
  if(scores.some((s,j)=>s>threshold&&wins[j]))return 1
  const tied=scores.map((s,j)=>s===threshold?j:null).filter(t=>t!==null)
  const total=k-count(scores,s=>s>threshold)
  const losses=count(tied,j=>!wins[j])
  let missed=1
  for(let i=0;i<total;i++)missed*=Math.max(0,losses-i)/(tied.length-i)
  return 1-missed
}

// Match branches at the exact first divergent action (+h personal turns)
// or the Shared game's first clash minus one (+h). The optional early
// subset requires the change already to have occurred by that anchor.
export function paired(row,h,clock,score){
  assert.ok(steps.includes(h)&&clocks.includes(clock))
  const tests=[]
  for(const r of row.roots){
    const round=clock==='split'?r.round:row.contact?.round-1
    if(!Number.isSafeInteger(round)||round<1||clock==='early'&&r.round>round)continue
    const u=row.branches[r.a],v=row.branches[r.b],point=round+h
    const left=u.frames[point],right=v.frames[point]
    assert.ok(left&&right)
    const a=score(left),b=score(right)
    const unresolved=!!left.x&&!!right.x
    const label=u.win!==v.win
    const scores=label?map(fields,k=>credit(a[k],b[k],u.win)):null
    tests.push({a:r.a,b:r.b,point,unresolved,label,scores})
  }
  return tests
}
export function slate(row,h,score){
  if(!row.contact||row.contact.round<=1||row.branches.length<2)return null
  const point=row.contact.round-1+h
  const states=row.branches.map(t=>t.frames[point])
  const scores=states.map(score),wins=row.branches.map(t=>t.win)
  const result=k=>map(fields,f=>retained(scores.map(t=>t[f]),wins,k))
  return {point,unresolved:states.every(t=>!!t.x),size:states.length,mixed:wins.some(Boolean)&&wins.some(w=>!w),
    won:wins.some(Boolean),top:result(1),two:result(2)}
}
const bounds=xs=>{
  const a=xs.toSorted((x,y)=>x-y)
  return [a[Math.floor(.025*draws)-1],a[Math.ceil(.975*draws)]]
}

// Each map contributes the mean of its informative seat means. Compare
// complete maps under one fixed player-count mix in all bootstrap draws.
function intervals(maps){
  if(maps.length<2)return null
  const strata=[...Map.groupBy(maps,t=>t.players).values()]
  const rank=[],vs=[],vsRandom=[]
  let seed=3571
  for(let i=0;i<draws;i++){
    let s=0,d=0,r=0
    for(const group of strata)for(let j=0;j<group.length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const p=group[Math.floor(seed*group.length/4294967296)].scores
      s+=p.value
      d+=p.value-p.score
      r+=p.value-p.random
    }
    rank.push(s/maps.length)
    vs.push(d/maps.length)
    vsRandom.push(r/maps.length)
  }
  return {draws,estimate:bounds(rank),differenceVsScore:bounds(vs),differenceVsRandom:bounds(vsRandom)}
}
export function aggregate(list){
  const active=list.filter(t=>t.items.length)
  const entries=active.flatMap(t=>t.items)
  const seats=active.map(t=>({key:t.key,players:t.players,scores:map(fields,k=>mean(t.items.map(o=>o[k])))}))
  const maps=[...Map.groupBy(seats,t=>t.key).values()].map(a=>({
    players:a[0].players,scores:map(fields,k=>mean(a.map(t=>t.scores[k])))
  }))
  return {maps:maps.length,seats:seats.length,pairs:entries.length,
    ties:count(entries,t=>t.value===.5),correct:count(entries,t=>t.value===1),
    equalMap:map(fields,k=>mean(maps.map(m=>m.scores[k]))),interval95:intervals(maps)}
}
function summary(rows,h,clock){
  const all=rows.flatMap(r=>r[h].pairs[clock])
  const data=cond=>aggregate(rows.map(t=>({...t,items:t[h].pairs[clock].filter(cond).map(p=>p.scores)})))
  return {available:all.length,sameOutcome:count(all,t=>!t.label),includingResolved:data(p=>p.label),
    pending:data(p=>p.label&&p.unresolved)}
}
function retention(rows,h){
  const part=rows.filter(t=>t[h].slate)
  const data=(cond,key)=>aggregate(part.map(t=>({...t,items:cond(t[h].slate)?[t[h].slate[key]]:[]})))
  return {seats:part.length,anyWin:count(part,t=>t[h].slate.won),mixed:count(part,t=>t[h].slate.mixed),
    top:data(t=>t.mixed&&t.unresolved,'top'),two:data(t=>t.mixed&&t.unresolved&&t.size>=3,'two'),
    overall:data(()=>true,'top')}
}
export function evaluate(verify=false){
  const model=frozen(),data=[2,3,4].map(readData),raw=data.flatMap(t=>t.rows)
  const keys=new Set(raw.map(t=>t.key))
  assert.equal(keys.size,108)
  assert.equal(raw.length,324)
  for(const k of model.plan.terrains)assert.ok(!keys.has(k),'Training map leaked into validation')
  const plan={revision,model:model.key,data:data.map(t=>digest(t.seal)),steps,clocks,fields,draws}
  const key=digest(plan),dir=join(home,'evaluation',key),score=cached(model)
  const rows=raw.map(t=>({i:t.i,seat:t.seat,key:t.key,players:t.players,
    ...map(steps,h=>({pairs:map(clocks,c=>paired(t,h,c,score)),slate:slate(t,h,score)}))}))
  const all=map(steps,h=>({...map(clocks,c=>summary(rows,h,c)),retention:retention(rows,h)}))
  const byPlayers=map([2,3,4],p=>map(steps,h=>summary(rows.filter(t=>t.players===p),h,'split')))
  const summaryFile={key,hash:digest(rows),seats:rows.length,maps:keys.size,
    trajectories:raw.reduce((s,t)=>s+t.branches.length,0),all,byPlayers}
  for(const [name,x] of Object.entries({plan,rows,summary:summaryFile}))write(dir,name,x,verify)
  console.log(JSON.stringify({dir,trajectories:summaryFile.trajectories}))
  for(const h of steps)for(const c of clocks)console.log(h,c,JSON.stringify(all[h][c].pending))
  return {dir,summary:summaryFile}
}
if(import.meta.main)evaluate(process.argv.includes('--verify'))
