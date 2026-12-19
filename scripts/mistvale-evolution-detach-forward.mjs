// Continue sealed map generations without modifying the archived gate.
// The first two cycles are calibration. Subsequent reporting uses only
// later search batches, and never reads dev outcomes or publishes weights.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {run as cycle} from './mistvale-evolution-detach-cycle.mjs'
import {update,decision} from './mistvale-evolution-detach-learning.mjs'
import {evaluate} from './mistvale-evolution-detach-gate.mjs'
const dir=join(root,'training/mistvale/evolution/detach')
const initial='73a408564434909ea78c744d110dcb6b5002cb032323ff13cb9bbaab657210bf'
const get=(path,k)=>read(join(path,k+'.json'))
const revision=version([import.meta.url,...['detach-learning','detach-gate','detach-cycle'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function audit(through,verify=false){
  assert.ok(Number.isSafeInteger(through)&&through>=34&&through<16384)
  const gate=join(dir,'gate',initial),plan=get(gate,'plan'),gateSummary=get(gate,'summary')
  assert.equal(digest(plan),initial)
  assert.equal(gateSummary.key,initial)
  const base=join(dir,'cycle'),start=get(join(base,plan.cycles[0]),'plan')
  let hash=start.parentHash,model=get(join(base,plan.cycles[0]),'initial')
  const stages=[],rows=[],known=new Set()
  const manifests=readdirSync(base).flatMap(key=>{
    const path=join(base,key)
    if(!existsSync(join(path,'plan.json'))||!existsSync(join(path,'summary.json')))return []
    const spec=get(path,'plan')
    return spec.revision===start.revision?[{key,spec,path}]:[]
  })
  for(let n=33;n<=through;n++){
    const candidates=manifests.filter(t=>t.spec.index===n&&t.spec.parentHash===hash)
    assert.equal(candidates.length,1,'Expected one closed generation for '+n)
    const {key,spec,path}=candidates[0],summary=get(path,'summary'),observed=get(path,'rows')
    assert.equal(digest(spec),key)
    assert.equal(summary.key,key)
    assert.equal(summary.hash,digest(observed))
    assert.deepEqual(get(path,'initial'),model)
    const checked=[]
    for(let j=1;j<=3;j++){
      const batch=get(path,j+'/rows'),tasks=spec.boards.slice(6*(j-1),6*j).flat()
      assert.equal(batch.length,tasks.length)
      for(const [i,t] of tasks.entries()){
        for(const field of Object.keys(t))assert.deepEqual(batch[i][field],t[field])
        assert.deepEqual(batch[i].pick,decision(model,t.players,t.cap))
      }
      for(const [terrain,group] of Map.groupBy(batch,t=>t.terrain)){
        assert.ok(!known.has(terrain))
        known.add(terrain)
        assert.equal(group.length,group[0].players)
        model=update(model,group)
      }
      assert.deepEqual(model,get(path,j+'/model'))
      checked.push(...batch)
    }
    assert.deepEqual(checked,observed)
    assert.equal(summary.model,digest(model))
    hash=digest(summary)
    if(n<=34)assert.equal(hash,plan.receipts[n-33])
    if(n===34)assert.equal(digest(model),gateSummary.model)
    stages.push({index:n,key,hash})
    if(n>=35||through===34)rows.push(...observed)
  }
  const scores=evaluate(rows)
  if(through===34)for(const k of Object.keys(scores))assert.deepEqual(scores[k],gateSummary[k])
  const spec={revision,initial,stages,first:through===34?33:35,through}
  const key=digest(spec),path=join(dir,'forward',key)
  const s={key,...scores,model:digest(model),scope:'training only'}
  write(path,'plan',spec,verify)
  write(path,'model',model,verify)
  write(path,'summary',s,verify)
  console.log(JSON.stringify({key,through,counts:s.counts,recommendation:s.recommendation}))
}
if(import.meta.main){
  const through=Number(process.argv[2]??34)
  if(process.argv.includes('--collect')){
    assert.ok(Number.isSafeInteger(through)&&through>=35&&through<16384)
    assert.ok(!process.argv.includes('--verify'))
    await cycle(through,Number(process.env.DETACH_WORKERS||3))
  }
  audit(through,process.argv.includes('--verify'))
}
