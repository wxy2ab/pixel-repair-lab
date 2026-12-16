import assert from 'node:assert/strict'
import {M} from './mistvale-v1312-runtime.mjs'
import {panel,json,trainJob} from './mistvale-v1312-data.mjs'
import {panel as history} from './mistvale-v1311-data.mjs'
import {features} from './features-mistvale-v1312.mjs'
import {extract} from './ranks-mistvale-v1312.mjs'
import {examine} from './learn-mistvale-v1312.mjs'
import {battle,load,schedule} from './arena-mistvale-v1312.mjs'
import {src,sha} from './mistvale-parallel.mjs'

const check=(a,b,key)=>{
  assert.equal(sha(JSON.stringify(a)),sha(JSON.stringify(b)),key)
  console.log('Native replay verified',key)
}
assert.equal(sha(src(new URL('../games/mistvale/v1312-weights.js',import.meta.url))),json('fit').sha)
check(M.v1312Weights,json('fit').weights,'weights')
function small(rows){
  const size=t=>t.config.sides*10+t.config.size+t.turns.length
  return rows.filter(t=>t.turns.some(b=>b.slots.some(f=>f.rows.some(r=>r.kind==='buff'))))
    .sort((a,b)=>size(a)-size(b))[0]
}
const example=small(history('train'))
check(features(example),panel('features/train')[example.i],'features/train/'+example.i)
for(const set of ['train','exam','extra','confirmation']){
  const t=small(panel(set))
  check(examine(trainJob(set,t.i),set),t,set+'/'+t.i)
  if(set==='train'||set==='exam')check(extract(t),panel('ranks/'+set)[t.i],'ranks/'+set+'/'+t.i)
}
await load('final')
for(const key of ['head','transfer']){
  const seats=panel(key+'/final')
  const k=seats.findIndex(t=>t.events['buff/complete']>0)
  assert.ok(k>=0)
  check(battle(schedule(key)[k],key,'final'),seats[k],key+'/final/'+k)
}
