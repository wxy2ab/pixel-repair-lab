// Regenerate forward statistics from every paid receipt. Keep opponents
// separate and retain both the failed controls and the recovered solutions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {snapshot,root} from './mistvale-evolution-tempo-cycle.mjs'
import {folder} from './mistvale-evolution-tempo-retrain.mjs'
import {home,sequence,data} from './mistvale-evolution-tempo-data.mjs'
import {plan} from './mistvale-evolution-tempo-plan.mjs'
import {audit,reach} from './mistvale-evolution-tempo-audit.mjs'
import {start} from './mistvale-evolution-tempo-search.mjs'

const revision=version([import.meta.url,'mistvale-evolution-tempo-retrain.mjs','mistvale-evolution-tempo-cycle.mjs'])
const sum=(a,k)=>a.reduce((n,t)=>n+t[k],0)
const fields=(rows,names)=>Object.fromEntries(names.map(k=>[k,sum(rows,k)]))
export function table(blocks){
  assert.ok(blocks.length)
  const all=blocks.flatMap(t=>t.scores),qs=Object.groupBy(all,t=>[t.mode,t.budget,t.refine].join('/'))
  const scores=Object.values(qs).map(a=>{
    assert.equal(a.length,blocks.length)
    const {mode,budget,refine}=a[0]
    return {mode,budget,refine,...fields(a,['spent','completed','retries','maps','improved','saved','lossesSaved'])}
  })
  const policies={}
  for(const k of Object.keys(blocks[0].policy))for(const family of Object.keys(blocks[0].policy[k])){
    const records=blocks.map(t=>t.policy[k][family])
    policies[k]??={}
    policies[k][family]=fields(records,['base','wins','changed','gained','lost','events'])
  }
  return {indices:blocks.map(t=>t.index),seats:108*blocks.length,
    reach:fields(blocks.map(t=>t.reach),['base','empty','possible','rescue','refine']),scores,policies}
}
function block(n){
  const {rows,hash}=data(n),starts=start(rows),snap=snapshot(n)
  assert.equal(snap.summary.rows,hash)
  assert.deepEqual(snap.summary.reach,reach(rows,starts))
  const log=read(join(root,String(n),'runs.json'))
  assert.equal(digest(log),snap.summary.runs)
  const scores=log.map(t=>audit(rows,starts,t)),policy=snap.summary.policy
  assert.deepEqual(scores,snap.summary.scores)
  const source=[snap.seal]
  if(n>5){
    const get=k=>read(join(folder,String(n),k+'.json'))
    const summary=get('summary'),runs=get('runs'),{key}=get('seal')
    assert.equal(key,digest(summary))
    assert.equal(summary.plan,digest(get('plan')))
    assert.equal(summary.source,snap.seal)
    assert.equal(summary.runs,digest(runs))
    assert.equal(summary.model,digest(get('model')))
    assert.deepEqual(summary.scores,runs.map(t=>audit(rows,starts,t)))
    policy.balance=summary.policy
    scores.push(...summary.scores);source.push(key)
  }
  const index=sequence[n]
  return {index,source,policy,scores,reach:snap.summary.reach}
}
export async function report({count=7,follow=false,verify=false}={}){
  assert.ok(Number.isInteger(count)&&count>=6&&count<=sequence.length&&!(verify&&follow))
  const blocks=[]
  for(let n=5;n<count;n++){
    const path=join(n===5?root:folder,String(n),'seal.json')
    if(follow){
      const end=Date.now()+86400000
      while(!existsSync(path)){
        assert.ok(Date.now()<end,'Pending forward section')
        await delay(20000)
      }
    }
    blocks.push(block(n))
    const spec={revision,stamp:blocks.map(t=>t.source),primary:plan.primary}
    const dir=join(home,'forward',digest(spec))
    const summary={key:digest(spec),hash:digest(blocks),v1312:table(blocks.slice(0,1)),
      shared:blocks.length>1?table(blocks.slice(1)):null}
    for(const [key,value] of Object.entries({plan:spec,blocks,summary}))write(dir,key,value,verify)
    const o=summary.shared??summary.v1312
    console.log(JSON.stringify({dir,indices:o.indices,reach:o.reach,
      main:o.scores.filter(t=>!t.refine&&t.budget===plan.primary).map(t=>[t.mode,t.maps,t.improved]),
      guard:o.policies.tempo.guard}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await report({...v,count:Number(v.count??7)})
}
