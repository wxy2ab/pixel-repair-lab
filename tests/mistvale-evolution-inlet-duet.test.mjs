import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {choose,train} from '../scripts/mistvale-evolution-inlet-duet-loop.mjs'
import {alternative} from '../scripts/mistvale-evolution-inlet-duet-second.mjs'
import {enabled} from '../scripts/mistvale-evolution-inlet-duet-second-loop.mjs'
import {secondModel,compile} from '../scripts/mistvale-evolution-inlet-duet-web.mjs'

const make=(trade=20)=>({
  limit:1,e:{offset:23,round:10,before:{kill:.1,loss:.2,defense:50},orders:[
    {trade,after:{kill:.9,loss:0,defense:40},v:Array(27).fill(0),strike:5,screen:6},
    {v:Array(27).fill(0),strike:6,screen:12}]},
  z:{trade,safety:0,before:{lethal:.2},after:{lethal:.2},change:0,risk:0}})
test('earlier or simultaneous retargeting prevents a second driver from intervening',()=>{
  const e=make(),gate=train([])
  for(const t of [0,22,23])assert.deepEqual(choose(gate,t,e),{eligible:false,use:false})
  for(const t of [24,null])assert.deepEqual(choose(gate,t,e),{eligible:true,use:true})
  assert.equal(choose(gate,24,{...e,limit:0}).eligible,false)
  assert.equal(choose(gate,24,make(4)).use,false)
})
test('future terminal, identity and exact future offset do not affect the decision',()=>{
  const gate=train([])
  const a=choose(gate,90,{...make(),winner:2,seat:1,after:true})
  assert.deepEqual(a,choose(gate,24,{...make(),winner:0,seat:0,after:false}))
})
test('the independent second-cell learner can refuse or recover after losses',()=>{
  const e=make().e,stance={heads:null,mix:0,penalty:1.25,margin:.02}
  const weights={stance,enabled:enabled([])}
  assert.equal(alternative(weights,e).index,1)
  assert.equal(alternative({...weights,enabled:enabled([-1,0])},e),null)
  assert.equal(alternative({...weights,enabled:enabled([-1,0,1])},e).index,1)
  assert.equal(alternative(weights,{orders:e.orders.slice(0,1)}),null)
  assert.equal(alternative(weights,{orders:[...e.orders].reverse()}),null)
})
test('the extra vote cannot bring training labels or private data into the browser',async()=>{
  const stance={heads:null,mix:0,penalty:1.25,margin:.02}
  const model={stance,enabled:true,duet:{gate:train([]),space:{...stance},
    attack:{live:Array(33).fill(0),heads:[null,null,null,null],mix:0,penalty:1.25,margin:.04,maxLoss:.22,margin2:.02}}}
  assert.throws(()=>secondModel({...model,history:[]}))
  assert.throws(()=>secondModel({...model,enabled:1}))
  assert.throws(()=>secondModel({...model,stance:{...stance,labels:[]}}))
  const code=await compile(model,true)
  assert.equal(typeof new Script(code+';stancePlayer.wrap').runInNewContext(),'function')
})
