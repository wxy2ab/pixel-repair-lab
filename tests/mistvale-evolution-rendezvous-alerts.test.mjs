import test from 'node:test'
import assert from 'node:assert/strict'
import {firstAlerts,count} from '../scripts/mistvale-evolution-rendezvous-alerts.mjs'

test('a late forecast or an accurate later shot cannot replace the first qualifying alert',()=>{
  function row(id,offset,chance,step){
    return {id,offset,prediction:{chance,zones:[{step}]},
      get actual(){throw Error('leaked result')},get first(){throw Error('leaked first strike')}}
  }
  const alerts=firstAlerts([row('a',0,.45,4),row('b',0,.99,1),row('c',1,.5,5),
    row('a',1,.5,3),row('c',3,.9,4),row('a',4,.95,5),row('b',3,.8,6)])
  assert.deepEqual([...alerts],[['c',1],['a',1]])
})
test('joint scoring charges both a wrong window and a wrong location',()=>{
  const rows=[{called:false},...[{actual:null},{actual:2,primary:true,any:true},
    {actual:3,timing:true,any:true},{actual:5,timing:true,any:true,primary:true}].map(t=>({called:true,...t}))]
  assert.deepEqual(count(rows),{seats:5,called:4,abstain:1,withinFive:3,inWindow:2,top:1,any:2})
})
