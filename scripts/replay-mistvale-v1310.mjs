// Deterministically replay a sample without the fast simulator hook.
import assert from 'node:assert/strict'
import {sha,src} from './mistvale-parallel.mjs'
import {panel,json,trainJob} from './mistvale-v1310-data.mjs'
import {M} from './mistvale-v1310-runtime.mjs'
import {episode} from './learn-mistvale-v1310.mjs'
import {drill} from './school-mistvale-v1310.mjs'
import {collect} from './confirm-mistvale-v1310.mjs'
import {battle,schedule} from './arena-mistvale-v1310.mjs'
function same(a,b,label){
  assert.equal(sha(JSON.stringify(a)),sha(JSON.stringify(b)),label)
  console.log('Verified',label)
}
assert.ok(!process.execArgv.some(p=>p.includes('mistvale-v13-fast')))
assert.equal(json('fit/2').sha,sha(src(new URL('../games/mistvale/v1310-weights.js',import.meta.url))))
same(M.v1310Weights,json('fit/2').weights,'release weights')
const school=panel('school')
for(const type of ['crossfire','buff','focus']){
  const t=school.find(g=>g.role===type&&g.groups.some(z=>z.rows.some(r=>r.kind===type)))
  same(drill(t.i),t,'school/'+t.i)
}
for(const epoch of [1,2,0]){
  const key=epoch?'train/'+epoch:'holdout'
  const t=panel(key).find(t=>t.groups.length>=3)
  const w=epoch===1?null:epoch===2?json('fit/1').weights:M.v1310Weights
  same(episode(trainJob(epoch,t.i),epoch,w),t,key+'/'+t.i)
}
for(const key of ['head','transfer']){
  const name=key+'/final',rows=panel(name)
  const idx=rows.findIndex(t=>t.trace.some(f=>f.name!=='base'))
  same(battle(schedule(key)[idx],key,'final'),rows[idx],name+'/'+idx)
}
const example=panel('confirmation').find(t=>t.groups.some(g=>g.changed))
same(collect(example),example,'confirmation/'+example.i)
