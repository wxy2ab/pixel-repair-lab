// Rebuild the retention projection. Never embed branch logs or references.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {root as upstream} from './mistvale-evolution-inlet-rung-credit.mjs'
import {root as source,adjust,plan} from './mistvale-evolution-inlet-rung-retain.mjs'
import {compileGuard} from './mistvale-evolution-inlet-rung-stop-web.mjs'
import {extract as original} from './mistvale-evolution-inlet-rung-credit-web.mjs'
export const file='Mistvale-Rung-Retain.html'
export const root=join(home,'../inlet-rung-retain-web')
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
export function extract(n){
  const prior=original(n),p=plan()
  eq(p,get(source,'plan'))
  let chain=digest(p),weights
  const memory=[]
  for(let j=0;j<n;j++){
    const seal=get(source,'closed-'+j),dir=join(source,'map-'+j)
    const current=get(upstream,'closed-'+j),model=get(join(upstream,'map-'+j),'model')
    const ticket=get(dir,'ticket'),rows=get(dir,'rows')
    eq(ticket,{j,chain,source:digest(current),m:ticket.m,history:digest(memory),model})
    eq([seal.j,seal.chain,seal.ticket,seal.source,seal.rows,seal.checked],
      [j,chain,digest(ticket),ticket.source,digest(rows),rows.length])
    const added=rows.filter(r=>r.teacher)
    eq(added.length,seal.targets)
    const stop=adjust(model.stop,memory.concat(rows.flatMap(r=>r.rows)))
    if(seal.passed){
      assert.ok(stop)
      for(const r of rows)eq([r.test.same,r.test.y],[true,r.goal.res])
      memory.push(...added.flatMap(r=>r.rows))
      if(memory.length>128)memory.splice(0,memory.length-128)
    }
    eq(memory.length,seal.retained)
    weights=seal.passed?{...model,stop}:model
    eq(get(dir,'model'),weights)
    eq(digest(weights),seal.model)
    chain=digest(seal)
  }
  eq(weights,{...prior.weights,stop:weights.stop})
  return {chain,weights}
}
export function pack(n,verify=false){
  return compileGuard(n,verify,extract(n),{root,file,revision,zh:'连续换招 · 胜局复核',en:'Verified prefixes'})
}
if(import.meta.main)console.log((await pack(Number(process.argv[3]),cli())).folder)
