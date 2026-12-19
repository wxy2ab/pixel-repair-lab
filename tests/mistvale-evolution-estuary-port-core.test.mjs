import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {demo,script,validate} from '../scripts/mistvale-evolution-estuary-port-core.mjs'
import {inputs} from '../scripts/mistvale-evolution-estuary-port-release.mjs'
import {lookup} from '../scripts/mistvale-evolution-estuary-choose.mjs'
import {choose,readSources} from '../scripts/mistvale-evolution-estuary-port-games.mjs'

test('only picks and risk parameters ship, not the outcome or search evidence',()=>{
  const {input,maps}=inputs(),spec=validate(input)
  assert.equal(maps.length,18)
  assert.equal(Object.keys(spec.policy).length,18)
  for(const row of Object.values(spec.policy))assert.deepEqual(Object.keys(row),['pick'])
  assert.deepEqual([...new Set(maps.map(t=>lookup(t.config,spec.policy)))].sort(),['anchor','bank','flank'])
  assert.throws(()=>validate({...spec,policy:{'4/all/4':{pick:'arbitrary'}}}))
  assert.throws(()=>validate({...spec,risk:{...spec.risk,dead:null}}))
})
test('coverage selection includes every demo branch and ignores outcome fields',()=>{
  const sources=readSources()
  for(const db of sources)for(const g of db.games)Object.defineProperty(g,'result',{get(){throw Error('Outcome read')}})
  const names=choose(sources,demo().policy).map(t=>t.arm)
  assert.deepEqual([...new Set(names)].sort(),['anchor','bank','base','flank','reach','screen','wing'])
})
test('one opening choice and one independent V13.12 memory per seat',async()=>{
  const code=await script(demo())
  const api=new Script(code+'\n;MistvaleEstuary').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  const seen=[]
  const M={v1312Model:{},v1312Turn(v,m){seen.push(m.memory);return {next:()=>({kind:'end'})}},
    townLimits:()=>({actions:1}),mapOf:()=>({}),scenarioMap:()=>({}),moves:()=>[],
    explored:()=>true,routes:()=>new Map(),wildAt(){},wildUnits:()=>[]}
  const config={sides:2,size:3,fog:'off',victory:'leaders'}
  const v={config,ffaId:1,side:0,round:1},a=api.driver(M),b=api.driver(M)
  const original=M.moves
  assert.equal(a(v).next(v).kind,'end')
  assert.equal(a.choice(),'anchor')
  v.config={...config,sides:3}
  v.round=2
  assert.equal(a(v).next(v).kind,'end')
  assert.equal(a.choice(),'anchor')
  b(v).next(v)
  assert.equal(b.choice(),'bank')
  assert.equal(seen[0],seen[1])
  assert.notEqual(seen[0],seen[2])
  assert.equal(M.moves,original)
  M.v1312Turn=()=>{throw Error('Interrupted')}
  assert.throws(()=>b(v),/Interrupted/)
  assert.equal(M.moves,original)
})
