// Descriptive sensitivity of one frozen player, not a refit. Removing the
// contribution of a z-scored field sets it to the training mean, not zero
// cash or an empty battlefield.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {home,code,disjoint} from './mistvale-evolution-observe-data.mjs'
import {frozen} from './mistvale-evolution-observe-fit.mjs'
import {scoreRow} from './mistvale-evolution-observe-eval.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

export function mask(gate,groups){
  const terms=Object.fromEntries(Object.entries(gate.terms).filter(([key])=>
    !groups.some(group=>key.startsWith(group+'/'))))
  return {...gate,terms}
}
export function analyze(){
  const {model,training,dir}=frozen(1)
  const folder=join(dir,'dev-3-4')
  const source=read(join(folder,'summary.json')),entries=read(join(folder,'decisions.json'))
  assert.equal(source.player,digest(model))
  assert.equal(source.decisions,digest(entries))
  assert.deepEqual(source.indices,[3,4])
  const inputs=source.sources.flatMap(signature=>{
    const {rows,...meta}=read(join(home,'input',code,'dev-'+signature.index+'.json'))
    assert.deepEqual(meta,signature)
    assert.equal(digest(rows),meta.hash)
    return rows
  })
  assert.equal(disjoint(training,inputs),disjoint(training)+72)
  assert.equal(entries.length,inputs.length)
  const {gate}=model
  const gates={noSpace:mask(gate,['space']),noBudget:mask(gate,['budget']),
    noBoth:mask(gate,['space','budget']),observed:gate}
  const rows=inputs.map((r,i)=>{
    const row=scoreRow(r,gates)
    assert.deepEqual(row.ratings.observed,entries[i].ratings.observed)
    assert.deepEqual(row.results.observed,entries[i].results.observed)
    return row
  })
  const {all}=report(rows,Object.keys(gates))
  return Object.fromEntries(['noSpace','noBudget','noBoth'].map(k=>{
    const name='observedVs'+k[0].toUpperCase()+k.slice(1)
    return [k,{...all.arms[k],restored:all.pairs[name]}]
  }))
}
if(import.meta.main)console.log(JSON.stringify(analyze()))
