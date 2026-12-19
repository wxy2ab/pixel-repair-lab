import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {publicModel,compile} from '../scripts/mistvale-evolution-inlet-stance-web.mjs'
import {compare,referee} from '../scripts/mistvale-evolution-inlet-stance-web-check.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

function sample(){
  return {heads:Array.from({length:4},()=>Array(34).fill(.002)),mix:.4,penalty:1.25,margin:.02}
}
test('the formation model adds sixteen features without including its search heads',async()=>{
  const m=sample()
  for(const w of m.heads)w.push(...Array(16).fill(.001))
  assert.throws(()=>publicModel(m))
  assert.throws(()=>publicModel(sample(),true))
  assert.throws(()=>publicModel({...m,ranks:[]},true))
  assert.deepEqual(publicModel(m,true),m)
  const kernel=await compile(m,true)
  assert.equal(typeof new Script(kernel+';stancePlayer.wrap').runInNewContext(),'function')
})
test('the offline student only accepts four finite public heads or a cold start',()=>{
  const m=sample(),copy=publicModel(m)
  assert.deepEqual(m,copy)
  m.heads[0][0]=Infinity
  assert.equal(copy.heads[0][0],.002)
  assert.throws(()=>publicModel(m))
  assert.throws(()=>publicModel({...sample(),ranks:[]}))
  assert.throws(()=>publicModel({...sample(),history:[]}))
  assert.throws(()=>publicModel({...sample(),heads:null}))
  assert.throws(()=>publicModel({...sample(),margin:NaN}))
  assert.throws(()=>publicModel({...sample(),mix:1.1}))
  assert.throws(()=>publicModel({...sample(),heads:[...copy.heads,copy.heads[0]]}))
  copy.heads[1].length=33
  assert.throws(()=>publicModel(copy))
  assert.equal(publicModel({...sample(),heads:null,mix:0}).heads,null)
})
test('the portable closure accepts a base player and the fixture parses separately',async()=>{
  const code=await compile(sample())
  assert.doesNotMatch(code,/stanceFixture|openTestGame|Shoal|window|document/)
  const api=new Script(code+'\n;stancePlayer').runInNewContext({},
    {contextCodeGeneration:{strings:false,wasm:false}})
  assert.deepEqual(Object.keys(api),['wrap'])
  const expected={kind:'end'},base=()=>({next:()=>expected})
  const start=api.wrap(()=>base)({}, {notify:assert.fail},base)
  assert.equal(start({}).next(),expected)
  assert.doesNotThrow(()=>new Script(referee()))
})
function fixture(){
  const move={kind:'move',id:2,x:4,y:1,z:0},shot={kind:'attack',id:2,target:3,attack:0}
  const trace=[[0,1,move],[0,1,shot],[0,1,{kind:'end'}],[1,1,{kind:'end'}]]
  const orders=[[{stage:'command/stance',round:1,offset:0,prior:{...shot},shot,action:move,style:'strike'},
    {stage:'command/stance-fire',round:1,offset:1,action:shot}],[]]
  const openings=['base','prior'],result={commands:[3,1],winner:0,rounds:1,losses:[0,2]}
  const data={combat:9,terrain:digest(['abc']),result,trace,hash:traceHash(trace)}
  return [{orders,openings,data},structuredClone({combat:9,tiles:['abc'],openings,orders,trace,result,controlled:3})]
}
test('parity includes every response, not just the final winner or target moves',()=>{
  const [one,real]=fixture()
  const r=compare(one,real,0)
  assert.deepEqual([r.commands,r.total,r.fires,r.changes[0].fired],[3,4,1,true])
  for(const change of [t=>t.trace[3][2].kind='wait',t=>t.orders[0].pop(),t=>t.openings.reverse(),
    t=>t.trace.pop(),t=>t.combat++,t=>t.tiles[0]='aaa',t=>t.result.losses[0]++,t=>t.controlled=0]){
    const changed=structuredClone(real)
    change(changed)
    assert.throws(()=>compare(one,changed,0))
  }
})
test('a shared implementation error changing the original target is rejected',()=>{
  const [one,real]=fixture()
  for(const t of [one,real])t.orders[0][0].prior.target=4
  assert.throws(()=>compare(one,real,0))
})
