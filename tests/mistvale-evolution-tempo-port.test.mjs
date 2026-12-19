import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {parameters,kernel,validate} from '../scripts/mistvale-evolution-tempo-port.mjs'
import {pick} from '../scripts/mistvale-evolution-tempo-port-browser.mjs'
import {decide,forecast,signals} from '../scripts/mistvale-evolution-tempo-signals.mjs'

const {model}=parameters()
const fixture={players:3,archer:1,shield:1,changed:1,pressure:20,hp:.9,shift:-1,
  attack:0,safer:2,reach:3,kill:.1,fog:1}

test('frozen deployment contains only intent and the public guard tables',()=>{
  validate(model)
  assert.deepEqual(Object.keys(model),['intent','policy'])
  assert.deepEqual(Object.keys(model.policy),['joint','solo'])
  for(const mutate of [
    m=>m.tables={},
    m=>m.policy.muster={},
    m=>m.policy.joint.loss['covered/1']={n:1,flip:0},
    m=>m.policy.joint.offers.all.seed=0,
    m=>m.policy.solo.offers.all.won=Infinity,
    m=>m.policy.solo.win.all.flip=m.policy.solo.win.all.n+1,
    m=>m.intent[0].n=42
  ]){
    const bad=structuredClone(model)
    mutate(bad)
    assert.throws(()=>validate(bad))
  }
})

test('portable code uses the real guard decision for moves and holds',()=>{
  const src=kernel()
  assert.doesNotMatch(src,/\b(preservation|constrained|workerData|checkpoint|snapshot|readFileSync)\b/)
  assert.ok(src.includes("sentry(M,ctx,model.intent,x=>decide(model.policy,'guard',x),observe)"))
  const at='return (M,ctx,model,observe)=>checked('
  const code=src.replace(at,'return {decide,forecast,signals};'+at)
  const api=new Script(code+'\nstartSentry').runInNewContext({})
  for(const players of [2,3,4])for(const changed of [0,1])for(const fog of [0,1]){
    const x={...fixture,changed,fog,players}
    for(const mode of ['joint','solo']){
      assert.deepEqual([...api.signals(mode,x)],signals(mode,x))
      assert.deepEqual({...api.forecast(model.policy,mode,x)},forecast(model.policy,mode,x))
    }
    const selected=api.decide(model.policy,'guard',x)
    assert.equal(selected,decide(model.policy,'guard',x))
    if(!changed)assert.notEqual(selected,'solo')
  }
  assert.equal(api.decide({},'guard',fixture),false)
})

test('fixture choice needs no future command or outcome and keeps distinct paths',()=>{
  const option=(offset,prior,fire,fog=0)=>({value:{offset,pick:{
    prior:{kind:prior},fire:{kind:fire},x:{...fixture,fog}
  }}})
  const choices=pick({policy:{}},[option(9,'attack','move'),option(4,'attack','move'),
    option(8,'attack','move',1),option(7,'move','attack'),{value:null}])
  assert.deepEqual(choices.map(t=>[t.j,t.route]),[
    [1,'keep/attack/move/0'],[2,'keep/attack/move/1'],[3,'keep/move/attack/0']
  ])
})
