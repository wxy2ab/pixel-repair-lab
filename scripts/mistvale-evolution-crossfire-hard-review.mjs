// Compare each two-sided exchange over the same parent-selected turns.
// A shifted engagement can also be compared by its own contact turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {inspect} from './mistvale-evolution-sentry-hard-games.mjs'
import {previous,home,replay} from './mistvale-evolution-crossfire-hard-source.mjs'
import {sources,key as baseline} from './mistvale-evolution-crossfire-hard-games.mjs'
export const keys={
  "battery": "f275cde73a904cd055ba26a89cb77f50ed6f0eb5896189e0cdd62334257ee08a",
  "gate": "894332f686243fe1062e63b50d372f8f2d096a72eda5dc54ad773582726dfc35",
  "hold": "16de70f1495e88f19e07a521934e2817fbbb4f617c909a9f60f6a546b94c6c0c",
  "look": "96b7eb61d7b096380ea1d44035857f785a56b842579bcaa8fef1a254ea6a3078"
}
const revision=version([import.meta.url,...['source','policy','games','gate','hold','look'].map(t=>'mistvale-evolution-crossfire-hard-'+t+'.mjs')])
export function delta(t,start){
  const turns=t.rows.filter(u=>u.r>=start&&u.r<start+3)
  const sum=k=>turns.reduce((n,t)=>n+t[k],0)
  return {n:turns.length,out:sum('outgoing'),incoming:sum('incoming'),kills:sum('kills'),lost:sum('dead'),
    net:sum('kills')-sum('dead'),damage:sum('dmgOut')-sum('dmgIn')}
}
export function sealed(group,roots){
  const key=keys[group],dir=join(home,key)
  const plan=read(join(dir,'plan.json')),rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
  assert.equal(key,digest(plan));assert.equal(plan.driver.previous,previous)
  assert.equal(plan.driver.key,baseline)
  assert.equal(digest(rows),summary.hash)
  assert.equal(summary.key,key);assert.equal(summary.n,plan.targets.length)
  assert.equal(summary.n,rows.length)
  const games=plan.targets.map((task,i)=>{
    const {arm,id}=task,src=roots[id],job=src.job
    assert.equal(task.parent,src.link)
    assert.deepEqual(task.controller,src.controller)
    const file=join(dir,arm,id+'.json.gz'),sample=packed(file)
    const t={job,task,file,key:digest([key,task])}
    const row=inspect({roots},t)
    assert.deepEqual(rows[i],row)
    assert.deepEqual(src.data.trace.slice(0,task.prefix.n),sample.data.trace.slice(0,task.prefix.n))
    const proof=join(dir,'proof-'+arm+'-'+id+'.json')
    if(row.actual.result.win)assert.deepEqual(read(proof),{link:row.link,key:t.key})
    return {kind:group,row,sample,src,proof,job,file}
  })
  return {games,summary}
}
export function review({verify=false,play=false,groups=Object.keys(keys)}={}){
  const {roots}=sources(),M=runtime(),undo=installKnownForts(M),rows=[]
  const dirs=[]
  try{
    for(const group of groups){
      const {games,summary}=sealed(group,roots)
      const plan={revision,group,summary,previous,baseline}
      const key=digest(plan),dir=join(home,'review',key),results=[]
      write(dir,'plan',plan,verify)
      for(const {job,sample,row} of games){
        const {id,arm,actual,link,start,split}=row,tag=id+'-'+arm
        const prior=read(join(home,'source',baseline,id+'.json'))
        if(!existsSync(join(dir,tag+'.json'))||play)write(dir,tag,replay(M,{job,...sample}),verify)
        const trace=read(join(dir,tag+'.json'))
        assert.equal(trace.link,link)
        assert.deepEqual(trace.result,sample.data.result)
        const {first}=trace,at=Math.max(start,prior.first)
        const before=delta(prior,at),after=delta(trace,at)
        results.push({group,id,arm,link,hash:digest(trace),changed:!!split,start,at,
          base:[row.baseline.survived,row.baseline.rank],result:[actual.survived,actual.rank],
          win:actual.result.win,original:prior.first,first,before,after,arrival:delta(trace,first),
          hold:sample.log.filter(t=>t.reason==='defer').length,commands:sample.log.length,
          teams:sample.log.filter(t=>t.crew?.length>=2).length,
          unavailable:sample.data.events.filter(t=>t.stage==='shift-unavailable').length})
      }
      const changed=results.filter(t=>t.changed)
      const totals={key,n:results.length,changed:changed.length,hash:digest(results),
        betterNet:changed.filter(t=>t.after.net>t.before.net).length,
        later:changed.filter(t=>t.first>t.original).length,earlier:changed.filter(t=>t.first<t.original).length,
        survived:changed.filter(t=>t.result[0]>t.base[0]).length,wins:changed.filter(t=>t.win).length}
      write(dir,'rows',results,verify)
      write(dir,'summary',totals,verify)
      console.log(group,JSON.stringify(totals))
      dirs.push(dir);rows.push(...results)
    }
  }finally{undo()}
  return {dirs,rows}
}
if(import.meta.main)review({verify:process.argv.includes('--verify'),play:process.argv.includes('--play'),
  groups:process.argv.filter(t=>t in keys).length?process.argv.filter(t=>t in keys):undefined})
