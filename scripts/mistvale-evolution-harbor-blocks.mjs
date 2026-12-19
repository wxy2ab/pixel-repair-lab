// Report disjoint six-batch windows, not a succession of overlapping
// lifetime rates. Reconstruct each policy from the preceding batches.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-harbor-games.mjs'
import {training,decide,metrics} from './mistvale-evolution-harbor-rolling.mjs'
const key='9dfe68a332953fdee15e87c19f5ae643f0aeb8556517ff2330e1317b3b8b98bc'
const revision=version([import.meta.url,'mistvale-evolution-harbor-rolling.mjs'])
export function run(verify=false){
  const source=join(home,'rolling',key),p=get(source,'plan')
  assert.equal(digest(p),key)
  const parent=join(home,'second',p.source),rows=get(parent,'rows')
  assert.equal(digest(rows),p.prior)
  const memory=training(rows),dir=join(source,'blocks',revision)
  const window=[],hashes=[]
  for(let index=58;index<=512;index++){
    const path=join(source,'batch-'+index)
    if(!existsSync(join(path,'summary.json')))break
    const plan=get(path,'plan'),s=get(path,'summary'),r=get(path,'rows')
    assert.deepEqual([plan.key,s.key,plan.index,s.index,plan.policy,s.policy,s.hash,r.length],
      [key,key,index,index,digest(memory),digest(memory),digest(r),18])
    assert.deepEqual(get(path,'policy'),memory)
    assert.ok(r.every(t=>t.index===index))
    const decisions=r.map(t=>decide(t,memory))
    assert.equal(digest(decisions),s.decisions)
    assert.deepEqual(get(path,'decisions'),decisions)
    window.push(...decisions)
    hashes.push(s.decisions)
    memory.push(...training(r))
    if(hashes.length===6){
      const start=index-5,study={key,revision,start,end:index,inputs:[...hashes],...metrics(window)}
      write(dir,start+'-'+index,study,verify)
      console.log(JSON.stringify({revision,start,end:index,totals:study.totals,difference:study.scores.all.pairs.pairedVsLearned}))
      window.length=hashes.length=0
    }
  }
  console.log(JSON.stringify({pending:hashes.length}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
