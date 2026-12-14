import test from 'node:test'
import assert from 'node:assert/strict'
import {M,dir} from '../scripts/mistvale-v6-runtime.mjs'
import {challenge} from '../scripts/mistvale-v5-drills.mjs'
import {readFileSync} from 'node:fs'

const selection=JSON.parse(readFileSync(new URL('v6-selection.json',dir)))
test('response to actual casualties can rescue a generated siege without restarts',async()=>{
  const {s}=challenge(2029),expected=selection.rows.find(r=>r.index===2029)
  const initial=structuredClone(s),modes=[]
  let actions=0,samples=0,commands=0
  while(s.phase==='playing'){
    const turn=s.round,driver=M.v6Turn(s)
    do{
      const snapshot=structuredClone(s)
      const a=s.side?M.ai(s):await driver.nextAsync(s,()=>true)
      assert.deepEqual(snapshot,s)
      assert.ok(a&&++actions<1600&&M.act(s,a),JSON.stringify(a))
      assert.ok(M.valid(s))
    }while(s.phase==='playing'&&s.round===turn)
    assert.equal(driver.next(s),null)
    modes.push([driver.index,driver.variant])
    samples+=driver.samples
    commands+=driver.commands
  }
  assert.equal(expected.search.won,false)
  assert.equal(s.phase,'won')
  assert.equal(actions,expected.shield.commands)
  assert.equal(samples,expected.shield.samples)
  assert.equal(commands,expected.shield.probes)
  assert.deepEqual(modes,expected.shield.modes)
  assert.ok(modes.some(([,v])=>v>=20))
  assert.equal(M.v6Turn(s),null)
  assert.equal(await M.v6Turn(initial,undefined,true,()=>false),null)
})

test('last order only uses public information and yields before spending',async t=>{
  const {s}=challenge(8)
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  lord.hp=7
  const copy=structuredClone(s)
  const makeTurn=()=>({next:()=>({kind:'end'}),index:0,variant:0,samples:0,commands:0})
  t.mock.method(M,'v5Turn',makeTurn)
  let checks=0
  const driver=M.v6Turn(s)
  assert.equal(await driver.nextAsync(s,()=>++checks<3),null)
  assert.ok(checks>=3)
  assert.deepEqual(s,copy)
  for(const [obj,key] of [[copy,'seed'],[copy,'rng'],[copy.eco,'rng']])
    Object.defineProperty(obj,key,{get(){throw Error('Private data')}})
  const guarded=M.v6Turn(copy),ordinary=M.v6Turn(s)
  const action=ordinary.next(s)
  assert.deepEqual(await guarded.nextAsync(copy,()=>true),action)
  assert.equal(guarded.samples,ordinary.samples)
  assert.ok(guarded.samples>=3)
  assert.ok(guarded.commands>=guarded.samples)
  assert.ok(M.act(s,action))
  while(!s.side&&s.phase==='playing')assert.ok(M.act(s,ordinary.next(s)))
  assert.ok(M.valid(s))
})
