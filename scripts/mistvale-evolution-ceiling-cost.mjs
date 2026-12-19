// Reconstruct the actual cost of each continuation from the first command
// of its turn. Report the wins retained at smaller, equal action allowances.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {ceiling} from './mistvale-evolution-ceiling.mjs'
import {progress,revise,traceHash} from './mistvale-evolution-rescue.mjs'

function start(trace,seat,t){
  const offset=trace.findIndex(([k,r])=>k===seat&&r===t.round)
  assert.ok(offset>=0&&offset<=t.offset)
  assert.equal(offset,t.replayFrom,'Wrong start of replay')
  assert.equal(trace.length-offset,t.cost.actions)
  assert.equal(traceHash(trace),t.after.hash)
  assert.equal(t.changed,t.after.hash!==t.parentHash)
}
export function auditCosts(row,result){
  const {seat,trace}=row
  assert.equal(row.rootCost.actions,trace.length)
  assert.equal(result.work.root,trace.length)
  const prior=new Map([['root',{trace,edits:[],hash:row.root.hash}]])
  const expense=new Map()
  for(const [arm,path] of [['main',row],['probe',row.probe]])if(path){
    for(const [i,t] of path.trials.entries()){
      const p=prior.get(t.parent===-1?'root':arm+'/'+t.parent)
      const full=p.trace.slice(0,t.offset).concat(t.suffix)
      const edits=revise(p.edits,t)
      // Restoring a canonical path never pays for superseded edits.
      assert.equal(traceHash(full),t.after.hash)
      prior.set(arm+'/'+i,{trace:full,edits,hash:t.after.hash})
      if(t.choice!==t.naturalIndex){
        const at=full.findIndex(([k,r])=>k===seat&&r===t.round)
        assert.ok(at>=0&&at<=t.offset)
        expense.set(JSON.stringify(edits),full.length-at)
      }
    }
  }
  const paid=new Set()
  let restore=0
  for(const p of result.parents){
    for(let n=1;n<=p.edits.length;n++){
      const key=JSON.stringify(p.edits.slice(0,n))
      if(paid.has(key))continue
      assert.ok(expense.has(key))
      restore+=expense.get(key)
      paid.add(key)
    }
  }
  assert.equal(restore,result.work.restore)
  for(const mode of ['greedy','beam']){
    const bank=new Map(prior)
    for(const [i,t] of result[mode].trials.entries()){
      const p=bank.get(t.parent)
      const full=p.trace.slice(0,t.offset).concat(t.suffix)
      start(full,seat,{...t,parentHash:p.hash})
      assert.deepEqual(progress({trace:full,outcome:t.after},seat),t.signals)
      bank.set('trial/'+i,{trace:full,hash:t.after.hash})
    }
  }
}
export async function costs(){
  const summary=await ceiling({budget:12,verify:true})
  const base=join(root,'training/mistvale/evolution'),dir=join(base,'ceiling/river-4-12')
  const data=read(join(dir,'config.json')).jobs.map(({i})=>{
    const {result}=packed(join(dir,'games',i+'.json.gz'))
    const {row}=packed(join(stagePath(join(base,'river'),4),'search',i+'.json.gz'))
    auditCosts(row,result)
    return result
  })
  function profile(arm){
    const wins=data.filter(r=>r[arm].outcome.win)
    const curve=[1,2,3,4,6,9].map(limit=>[limit,wins.filter(r=>r[arm].spent<=limit*r.work.root).length])
    assert.equal(curve.at(-1)[1],summary[arm].wins)
    return {curve,won:wins.map(t=>t.i),only:wins.filter(t=>!t[arm==='beam'?'greedy':'beam'].outcome.win).map(t=>t.i)}
  }
  return {maps:data.length,greedy:profile('greedy'),beam:profile('beam'),union:summary.union}
}
if(import.meta.main)console.log(JSON.stringify(await costs()))
