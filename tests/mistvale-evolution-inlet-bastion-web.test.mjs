import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {bundle} from '../scripts/mistvale-evolution-inlet-bastion-web-bundle.mjs'
import {compact,accept,predict} from '../scripts/mistvale-evolution-inlet-bastion-web-score.mjs'
const x={round:4,war:0,limited:2,large:0,secondSeat:0,full:0,fog:0,rich:0,garrison:0,shelter:0,
  evade:0,adjacent:0,points:0,distance:0,own:0,distant:0,usRange:0,themAdvance:0,unseen:0,
  usStep:0,themStep:0,hp:0,holes:0,income:0}
const features=Array(23).fill(0)
const arms=['guard-early','evade-late','guard-late','evade-early']
const fixture=(d=0,t=0)=>({won:true,rounds:99,v:[...features],
  credits:arms.map((_,i)=>({delta:i===2?d:0,timeout:i===2?t:0,alias:false,actions:117,hit:true}))})
const pick=m=>predict(compact(m),features,arms)
test('two saves on the same map are insufficient, and a second map enables the arm',()=>{
  const one={pause:false,past:[fixture(1),fixture(1)]}
  assert.equal(pick(one),'base')
  const two={...one,past:[...one.past,fixture(1),fixture()]}
  assert.equal(pick(two),'guard-late')
  assert.equal(compact(two).centres.length,3)
  assert.deepEqual(compact({...two,pause:true}),{pause:true,centres:[]})
  assert.throws(()=>compact({past:[fixture()]}),/paired/)
})
test('weighted losses and timeout penalties, strict threshold and declaration order',()=>{
  const state={pause:false,past:[fixture(1),fixture(-1),fixture(1),fixture(0,1)]}
  assert.equal(pick(state),'guard-late')
  state.past[0]=fixture(1,1)
  assert.equal(pick(state),'base')
  assert.equal(predict({centres:[[...features,.4,0,0,0]]},features,arms),'base')
  assert.equal(predict({centres:[[...features,0,1,1,0]]},features,arms),'evade-late')
  assert.throws(()=>accept({pause:false,centres:[Array(27).fill(Infinity)]}))
  assert.throws(()=>accept({pause:false,centres:[Array(27)]}))
  assert.throws(()=>accept({pause:false,centres:[features]}))
})
test('browser package omits examples and isolates user-provided weights from later mutation',async()=>{
  const {js,params}=await bundle({pause:false,past:[fixture(1),fixture(),fixture(1),fixture()]})
  assert.doesNotMatch(js,/credits|\\.past\\b|\\.won\\b|\\.actions\\s*:\\s*117|epoch|\\.alias\\b/)
  const api=new Script(js+'\n;globalThis.MistvaleBastion').runInNewContext(Object.create(null),
    {contextCodeGeneration:{strings:false,wasm:false}})
  assert.deepEqual(Object.keys(api).sort(),['actor','bind','policy'])
  assert.equal(api.policy(x),'guard-late')
  assert.throws(()=>api.policy({...x,round:5}))
  const live=api.bind(params)
  params.centres[0][25]=-2
  assert.equal(live.policy(x),'guard-late')
  assert.equal(api.bind(params).policy(x),'base')
  assert.equal(api.policy(x),'guard-late')
  assert.throws(()=>api.bind({pause:true,centres:params.centres}))
  const base=v=>({next:()=>v.round})
  const start=api.actor({}, {},base,assert.fail)
  for(const [round,sides] of [[3,2],[4,3],[5,2]])
    assert.equal(start({round,config:{sides}}).next(),round)
})
