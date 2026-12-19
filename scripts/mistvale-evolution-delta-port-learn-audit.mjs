// Descriptive comparison on search panels only. No fitting to these
// comparisons, no development data and no writes to any archive.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {book} from './mistvale-evolution-delta-train.mjs'
import {sample,describe} from './mistvale-evolution-delta-port-learn.mjs'
import {diagnostic} from './mistvale-evolution-delta-port-learn-probe.mjs'

export function compare(entries){
  const r={switches:0,changed:0,gained:0,lost:0,bothWon:0,neitherWon:0,
    fixedLosses:0,finalLosses:0,fixedTimeouts:0,finalTimeouts:0}
  for(const {fixed,final,first,name} of entries){
    if(first===name)continue
    r.switches++
    r.changed+=Number(fixed.hash!==final.hash)
    r[fixed.win?(final.win?'bothWon':'lost'):(final.win?'gained':'neitherWon')]++
    r.fixedLosses+=fixed.losses
    r.finalLosses+=final.losses
    r.fixedTimeouts+=Number(fixed.timeout)
    r.finalTimeouts+=Number(final.timeout)
  }
  return r
}

export function audit(rows,model,all=false){
  const {selected,summary}=sample(rows,model)
  const samples=new Set(selected.map(t=>t.row))
  const entries=rows.map(row=>{
    const {first,final}=describe(row,model)
    const {i,index,seat,players,results}=row
    return {index,i,seat,players,sample:samples.has(row),first,name:final,
      base:results.base,fixed:results[first],final:results[final]}
  })
  const tally=summary.map(({players,switches,changed})=>{
    const r=compare(entries.filter(t=>t.players===players))
    assert.deepEqual([r.switches,r.changed],[switches,changed])
    return {players,...r}
  })
  const steps=Object.fromEntries([...Map.groupBy(entries.filter(t=>t.first!==t.name),
    t=>t.first+'->'+t.name)].map(([key,subset])=>[key,compare(subset)]))
  return {model:digest(model),maps:new Set(entries.map(t=>t.i)).size,seats:entries.length,
    switchedOnly:compare(entries),byPlayers:tally,bySwitch:steps,
    cases:all?entries:entries.filter(t=>t.sample)}
}
if(import.meta.main){
  const {values}=parseArgs({options:{all:{type:'boolean'}}})
  const db=book(63),probe=diagnostic(db)
  assert.equal(db.plan.split,'search')
  console.log(JSON.stringify({training:db.key,split:db.plan.split,
    frozen:audit(db.rows,db.models.dynamic,values.all),
    diagnostic:audit(db.rows,probe.weights.model,values.all)},null,2))
}
