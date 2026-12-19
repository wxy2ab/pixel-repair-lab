// Paired accounting on fixed calendar windows. Losing the whole army
// early cannot earn a zero loss for the missing turns.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {cycles} from './mistvale-evolution-circuit-relief-origin.mjs'
import {run} from './mistvale-evolution-circuit-relief-games.mjs'
const total=(rows,f)=>rows.reduce((x,t)=>x+f(t),0)
export function period(history,first,count){
  const range=history.filter(t=>t.complete&&t.round>=first&&t.round<first+count)
  assert.ok(range.every((t,i)=>t.round===first+i))
  return {n:range.length,full:range.length===count,dead:total(range,t=>t.dead),hp:total(range,t=>t.hp),
    own:total(range,t=>t.own),chief:range.filter(t=>t.chiefLost).length}
}
export function interval(t,history){
  const span=(first,n)=>({parent:period(t.history,first,n),child:period(history,first,n)})
  return {pivot:span(t.pivot.round,1),three:span(t.pivot.round-1,3),later:span(t.pivot.round+2,3)}
}
export function summary(rows){
  const n=f=>rows.filter(f).length
  function stats(key){
    const pairs=rows.filter(t=>t[key].parent.full&&t[key].child.full)
    const count=f=>pairs.filter(f).length
    const totalSide=side=>Object.fromEntries(['dead','hp','own','chief'].map(k=>[k,total(pairs,t=>t[key][side][k])]))
    const delta=t=>t[key].child.dead-t[key].parent.dead
    return {pairs:pairs.length,parent:totalSide('parent'),child:totalSide('child'),
      down:count(t=>delta(t)<0),up:count(t=>delta(t)>0),
      betterRankWithFewer:count(t=>delta(t)<0&&t.rank>0),worseRankWithFewer:count(t=>delta(t)<0&&t.rank<0),
      longerWithFewer:count(t=>delta(t)<0&&t.turns>0),shorterWithFewer:count(t=>delta(t)<0&&t.turns<0)}
  }
  return {n:rows.length,affected:n(t=>t.log>0),moves:total(rows,t=>t.moved),moved:n(t=>t.moved>0),
    longer:n(t=>t.turns>0),shorter:n(t=>t.turns<0),
    pivot:stats('pivot'),three:stats('three'),later:stats('later')}
}
export async function review({verify=false,audit=false}={}){
  const {db,rows,all,summary:receipt}=await run({verify:true})
  const input={revision:version([import.meta.url,'mistvale-evolution-circuit-relief-games.mjs',
    'mistvale-evolution-circuit-relief-origin.mjs']),source:db.key,rows:receipt.hash}
  const dir=join(db.dir,'review',digest(input))
  write(dir,'plan',input,verify)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const results=all.map(({job,file},i)=>{
      const r=rows[i],t=db.targets.find(v=>v.id===job.id),{log,data}=packed(file)
      const name=r.id+'-'+r.arm
      const history=verify&&!audit?read(join(dir,name+'.json')):cycles(M,job,data)
      if(!verify||audit)write(dir,name,history,verify)
      assert.equal(period(history,r.start,1).n>0||data.result.winner===t.seat||data.result.outAt[t.seat]!=null,true)
      return {id:t.id,arm:r.arm,link:r.link,trace:digest(history),rank:r.rank,turns:r.turns,
        log:log.length,moved:log.filter(e=>e.action.kind==='move').length,...interval(t,history)}
    })
    const report={key:digest(input),hash:digest(results),
      ...Object.fromEntries(db.plan.arms.map(arm=>[arm,summary(results.filter(t=>t.arm===arm))]))}
    write(dir,'rows',results,verify)
    write(dir,'summary',report,verify)
    console.log(JSON.stringify(report))
    return {dir,results,report}
  }finally{undo()}
}
if(import.meta.main)await review({verify:process.argv.includes('--verify'),audit:process.argv.includes('--audit')})
