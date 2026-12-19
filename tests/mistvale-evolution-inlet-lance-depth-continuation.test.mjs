import test from 'node:test'
import assert from 'node:assert/strict'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {bind,root,run} from '../scripts/mistvale-evolution-inlet-lance-depth-continuation.mjs'
import {root as legacy} from '../scripts/mistvale-evolution-inlet-lance-depth-study.mjs'
import {root as pairs} from '../scripts/mistvale-evolution-inlet-lance-pair-study.mjs'
import {history} from '../scripts/mistvale-evolution-inlet-lance-pair-data.mjs'
import {freeze,pages} from '../scripts/mistvale-evolution-inlet-lance-routing-study.mjs'

const eq=assert.deepEqual
function packet(){
  const tag='series-10',rows=get(pairs,'rows-'+tag),page=get(pairs,tag)
  const old=get(pairs,'model-9'),after=get(pairs,'model-10')
  const inputs=[...history(10)].at(-1),source=digest(get(pairs,'series-9'))
  return {inputs,page,source,old,after,rows}
}
test('the full 108-seat SEARCH source cannot substitute for the sealed 72-seat market packet',()=>{
  const {inputs,page,source,old,after,rows}=packet(),full=[...pages(freeze(),10)].at(-1)
  eq([full.source,full.page,full.rows.length,inputs.pairs.length],['series',10,108,72])
  assert.notEqual(full.seal,inputs.seal)
  eq(bind(10,inputs,page,source,old,after,rows).size,24)
  assert.throws(()=>bind(10,{...inputs,seal:full.seal},page,source,old,after,rows))
  assert.throws(()=>bind(10,inputs,page,source,after,old,rows))
  assert.throws(()=>bind(10,inputs,page,digest(page),old,after,rows))
  const changed=rows.slice().reverse()
  assert.throws(()=>bind(10,inputs,{...page,rows:digest(changed)},source,old,after,changed))
  inputs.pairs[0].results.base.actions++
  assert.throws(()=>bind(10,inputs,page,source,old,after,rows))
})
test('rebuild through 11 without writing and match both the legacy state and the per-seat budgets',async()=>{
  const [a,b]=await run('verify',11)
  eq([get(root,'plan').legacy,a.before,b.before,b.chain],
    [digest(get(legacy,'through-9')),get(legacy,'through-9').state,a.state,digest(a)])
  for(const r of [a,b]){
    eq([r.manifest.length,r.same.seats,r.state],[24,72,digest(get(root,'state-'+r.j))])
    const {original,same,reduced}=r.totals
    eq([same.cap,same.hit-original.hit,reduced.hit-original.hit],[original.cap,r.same.net,r.reduced.net])
    for(const t of r.manifest){
      const x=t.routes
      eq(x.reduced.cap,Math.floor(.95*x.original.cap))
      for(const y of Object.values(x))assert.ok(y.paid<=y.cap)
    }
  }
})
