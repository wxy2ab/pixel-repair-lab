import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {publicModel,pack} from '../scripts/mistvale-evolution-inlet-lance-breakwater-web.mjs'
import {plans} from '../scripts/mistvale-evolution-inlet-lance-breakwater-guard.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-lance-breakwater-web-check.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
test('fixed screen HTML rebuilds offline and publishes only declared parameters',async()=>{
  eq(publicModel(plans.screen),{name:'screen',start:6,last:40,turns:3,steps:3})
  assert.throws(()=>publicModel(plans.focus))
  assert.throws(()=>publicModel({...plans.screen,seed:23}))
  const {manifest,folder}=await pack(true)
  eq([manifest.base,manifest.split,manifest.promotion,manifest.policy],
    ['V13.12','search',false,digest(plans.screen)])
  const js=readFileSync(join(folder,'breakwater.js'),'utf8')
  assert.doesNotMatch(js,/\b(?:7534|414|traceHash|winner|replay|commit|trainingRows)\b/)
})
test('command mismatches, changed opponents and fabricated intervention reports fail comparison',()=>{
  const action={kind:'attack',id:4,target:7,attack:1}
  const trace=[[1,9,action],[2,9,{kind:'end'}]]
  const event={round:9,action,stage:'command/breakwater',plan:'screen',why:'strike',offset:0}
  const actual={combat:11,tiles:['..'],result:{commands:[0,1,1]},trace,
    orders:[[],[event],[]],controlled:1}
  const one=structuredClone({orders:actual.orders,data:{combat:11,terrain:digest(actual.tiles),trace,result:actual.result,hash:'fixture'}})
  eq(compare(one,actual,1).total,2)
  for(const mutate of [
    a=>a.trace[1][2].kind='wait',
    a=>a.trace[0][2].attack=0,
    a=>a.orders[1][0].offset=1,
    a=>a.controlled=0,
    a=>a.trace.pop()
  ]){
    const changed=structuredClone(actual)
    mutate(changed)
    assert.throws(()=>compare(one,changed,1))
  }
})
