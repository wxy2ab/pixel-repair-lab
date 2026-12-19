// Freeze the controller and retry head before each new block. Start from
// an existing training fit. No test labels, production changes or promotion.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {predict} from './mistvale-evolution-wardpair-learn.mjs'
import {home,run as games,setup} from './mistvale-evolution-wardpair-games.mjs'
import {run as fit} from './mistvale-evolution-wardpair-fit.mjs'
import {run as range} from './mistvale-evolution-wardpair-range.mjs'

const revision=version([import.meta.url,...['wardpair-fit','wardpair-learn','wardpair-games',
  'wardpair-policy','wardpair-range','pivot-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function weights(key){
  assert.match(key,/^[0-9a-f]{64}$/)
  const dir=join(home,'fit',key),plan=get(dir,'plan'),result=get(dir,'summary')
  assert.equal(key,digest(plan))
  assert.equal(result.key,key)
  assert.equal(plan.split,'search')
  const model=get(dir,'after-'+plan.through)
  assert.equal(digest(model),result.model)
  const rows=get(dir,'rows')
  assert.equal(digest(rows),result.hash)
  return {model,n:plan.through,seen:new Set(rows.map(t=>t.terrain))}
}
export function check(before,model,tasks){
  assert.equal(before.model,digest(model))
  assert.equal(before.forecasts.length,tasks.length)
  for(const [j,p] of before.forecasts.entries()){
    assert.equal(p.id,tasks[j].i+'/'+tasks[j].seat)
    assert.deepEqual(p.prediction,p.x?predict(model,p.x):null)
  }
}
export async function cycle(key,through,threads,verify=false){
  assert.ok(Number.isSafeInteger(through)&&through<=40&&through>weights(key).n)
  for(;;){
    const {model,n,seen}=weights(key),index=n+1
    const db=setup(index)
    for(const t of db.tasks)assert.ok(!seen.has(t.terrain))
    const request={index,revision,source:key,model:digest(model),games:db.key}
    const folder=join(home,'cycle',digest(request))
    if(!existsSync(join(folder,'frozen.json'))){
      assert.ok(!existsSync(join(db.dir,'plan.json')),'Cannot predeclare an existing block')
    }
    write(folder,'frozen',request,verify)
    console.log(JSON.stringify({frozen:digest(request),index,model:request.model}))
    await games(index,verify,threads)
    range([index],verify)
    const report=fit(index,verify)
    const before=get(join(home,'fit',report.key),'before-'+index)
    check(before,model,db.tasks)
    write(folder,'result',{key:report.key,model:report.model,choices:digest(before),won:report.archive.won},verify)
    if(index===through)return report.key
    key=report.key
  }
}
if(import.meta.main)await cycle(process.argv[2],Number(process.argv[3]),Number(process.env.WARD_WORKERS||2),process.argv.includes('--verify'))
