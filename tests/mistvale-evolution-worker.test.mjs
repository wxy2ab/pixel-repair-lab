import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {schedule} from '../scripts/mistvale-evolution-arena.mjs'
import {batch,environment,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {effective,options} from '../scripts/train-mistvale-evolution.mjs'

test('Training workers apply the same strategic limit in search, evaluation and equality checks',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-worker-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const {config,seat,i}=schedule({maps:1,streams:1,seed:10})[1]
  config.limit=11
  const job={config,seat,i,rival:'v1312'}
  const {heads}=read(join(root,'training/mistvale/evolution/warmup/model.json'))
  const strategy={...empty(),heads:{strategy:heads.strategy}}
  const bounded={...strategy,strategyLimit:0}
  assert.notEqual(effective(strategy),effective(bounded))
  assert.equal(effective({...bounded,stage:99}),effective(bounded))
  const tasks=[empty(),strategy,bounded].map((weights,i)=>({job,type:'play',weights,file:join(dir,i+'.gz')}))
  tasks.push({job,type:'search',budget:1,file:join(dir,'search.gz')})
  const [original,unlimited,limited,search]=await batch({tasks,source:environment(),threads:1,pool:{champion:bounded}})
  assert.notDeepEqual(unlimited.trace,original.trace)
  assert.deepEqual(limited.trace,original.trace)
  assert.deepEqual(search.trace,original.trace)
  assert.notEqual(environment(),environment(true))
  assert.throws(()=>options(['--upgrade']))
  assert.throws(()=>options(['--name','transfer']))
})
