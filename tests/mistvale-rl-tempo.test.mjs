import test from 'node:test'
import assert from 'node:assert/strict'
import {tempoSample,tempoBias} from '../scripts/mistvale-rl-tempo.mjs'
import {newTurn,random,record} from '../scripts/mistvale-rl-menu.mjs'
import {infer} from '../scripts/mistvale-rl-actor.mjs'

const end={kind:'end'}
const move=(id,x)=>({kind:'move',id,x,y:0,z:0})
const attack=(target=3)=>({kind:'attack',id:1,target,attack:0})
const shop=op=>({kind:'economy',op,type:'wood'})
const state=()=>({units:[
  {id:1,side:0,type:'leader',hp:20,x:2,y:0},
  {id:2,side:0,type:'infantry',hp:15,x:2,y:0},
  {id:3,side:1,type:'leader',hp:30,x:6,y:0},
  {id:4,side:1,type:'archer',hp:14,x:7,y:0}
],config:{mode:'war'},villages:{}})
const M={
  mapOf:()=>({w:11,h:1,tiles:['...........']}),
  distance:(a,b)=>Math.abs(a.x-b.x),
  stats:()=>({attacks:[{reach:1}]}),
  explored:(v,p)=>p.x<=4
}

test('tempo proposals are reproducible subsets with unit and operation coverage',()=>{
  const actions=[end,...Array.from({length:80},(_,i)=>move(1,i)),move(2,3),
    shop('buy'),shop('sell'),shop('build'),attack()]
  const picks=tempoSample(actions,random(3),7)
  assert.deepEqual(picks,tempoSample(actions,random(3),7))
  assert.equal(picks[0],end)
  assert.equal(new Set(picks).size,7)
  assert.ok(picks.every(a=>actions.includes(a)))
  assert.ok(actions.slice(-5).every(a=>picks.includes(a)))
  assert.equal(actions.length,86)
  assert.throws(()=>tempoSample(actions,random(3),1))
})

test('relative group weights survive menu dilution, movement history and new attacks',()=>{
  const v=state(),turn=newTurn(v)
  const options=[end,move(1,1),move(1,4),move(2,4),attack(3),attack(4)]
  const b=tempoBias(M,v,turn,options)
  assert.ok(b.every(Number.isFinite))
  assert.ok(b[4]>b[5]&&b[5]>b[2]&&b[2]>b[1])
  const extra=tempoBias(M,v,turn,[...options,move(1,3)])
  const sum=xs=>xs.reduce((n,x)=>n+Math.exp(x),0)
  assert.ok(Math.abs(sum(b)-sum(extra))<1e-10)
  record(turn,move(1,3))
  const next=tempoBias(M,v,turn,options)
  assert.ok(next[2]<next[3])
  record(turn,move(2,3))
  const spent=tempoBias(M,v,turn,options.slice(0,4))
  assert.ok(spent[0]>Math.max(...spent.slice(1)))
})

test('unexplored enemies and cells cannot influence the prior',()=>{
  const v=state(),turn=newTurn(v)
  v.fog=true
  Object.defineProperty(v.config,'seed',{get(){throw Error('Seed access')}})
  const masked={...M,mapOf:()=>({w:11,h:1,tiles:[new Proxy({},{
    get(_,x){if(+x>4)throw Error('Unexplored tile')}
  })]})}
  const options=[end,move(1,1),move(1,6)]
  const bias=tempoBias(masked,v,turn,options)
  v.units=v.units.filter(u=>u.side===0)
  assert.deepEqual(tempoBias(masked,v,turn,options),bias)
  assert.ok(bias[2]>bias[1])
})

test('city work remains stochastic and the saved logp includes the full prior',()=>{
  const v=state(),turn=newTurn(v)
  v.config={mode:'city',project:'either',buildings:3}
  const options=[end,shop('build'),shop('project'),shop('sell')]
  const bias=tempoBias({...M,projectLevel:()=>1},v,turn,options)
  assert.ok(bias[2]>bias[1]&&bias[1]>bias[3])
  const net={H:1,D:1,W:[0],R:[0],K:[0,0],F:[0],V:[0,0]}
  const input={state:[1],features:options.map(()=>[0]),bias}
  const sum=bias.reduce((n,x)=>n+Math.exp(x),0)
  let cdf=0
  for(const [index,x] of bias.entries()){
    const p=Math.exp(x)/sum
    const y=infer(net,input,null,()=>cdf+p/2)
    assert.equal(y.chosen,index)
    assert.ok(Math.abs(y.logp-Math.log(p))<1e-10)
    cdf+=p
  }
})
