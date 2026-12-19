import assert from 'node:assert/strict'
import test from 'node:test'
import {compile,project} from '../scripts/mistvale-evolution-inlet-scout-selector-web.mjs'
import {contest,pageDriver,compare} from '../scripts/mistvale-evolution-inlet-scout-selector-web-check.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'

const arms=['pair','marksman','repeat','v0','v1','v2','v3','v5','v4','keep','travel','escort']
const make=()=>Object.fromEntries([2,3,4].map(n=>[n,{
  expert:'seeded',weights:Object.fromEntries(arms.map(k=>[k,Array(33).fill(0)]))
}]))
const model=make(),js=await compile(model),api=sandbox(js,'MistvaleScoutSelector')
const v=Array(31).fill(0)
const scene=round=>({round,visible:true,allFog:false,foes:1,distance:20,funds:90,units:4,hp:40,
  fort:false,cover:0,patch:false,gap:4,exposure:1,quotes:{}})

test('freeze exactly the three live experts and exclude inactive coefficients and search records',async()=>{
  assert.deepEqual(project(model),{2:{expert:'seeded'},3:{expert:'seeded'},4:{expert:'seeded'}})
  const other=make()
  other[3].weights.pair[8]=99
  assert.equal(await compile(other),js)
  for(const text of [js,contest.toString(),pageDriver.toString()])
    assert.doesNotMatch(text,/468054|468004|468011|archive|ticket|winner|closed-85|scout-fit|rankFirst/)
  for(const bad of [{expert:'other'},{win:true},{index:[]},{weights:{}},
    {weights:{...other[3].weights,v3:Array(33)}},{weights:{...other[3].weights,v3:Array(33).fill(Infinity)}}])
    assert.throws(()=>project({...other,3:{...other[3],...bad}}))
})
test('the admitted learned expert consumes its own 33-element heads',async()=>{
  const promoted=make()
  promoted[3].expert='learned'
  promoted[3].weights.v2[0]=2
  const live=project(promoted)
  assert.ok(!live[2].weights&&!live[4].weights)
  assert.notEqual(live[3].weights.v2,promoted[3].weights.v2)
  const active=sandbox(await compile(promoted),'MistvaleScoutSelector')
  assert.equal(active.vote(3,v,scene(4),4),'v2')
  assert.equal(api.vote(3,v,scene(4),4),'marksman')
})
test('the seeded duel can switch on round five, with no lookahead on round four',()=>{
  const opening=scene(4)
  for(const key of ['quotes','winner','rng','seed','late'])
    Object.defineProperty(opening,key,{get(){throw Error('Forbidden '+key)}})
  assert.equal(api.vote(2,v,opening,4),'wait')
  assert.equal(api.vote(3,v,opening,4),'marksman')
  assert.equal(api.vote(4,v,opening,4),'pair')
  const quiet=scene(5)
  assert.equal(api.vote(2,v,quiet,5),'base')
  for(const k of ['v3','v4','v5']){
    const shot={loss:.05,kill:.8,counter:.1,fraction:.95,target:82}
    const q={...quiet,quotes:{[k]:{shots:[shot],cash:90,cost:12,stalled:false}}}
    assert.equal(api.vote(2,v,q,5),k)
  }
  assert.equal(api.vote(2,v,null,5),'base')
})
test('parity checks decision inputs as well as commands and terminal outcomes',()=>{
  const move={kind:'move',id:8,x:4,y:3,z:0}
  const one={combat:9,tiles:['...'],trace:[[0,4,{kind:'end'}],[1,4,{kind:'end'}],[0,5,move]],
    orders:[{offset:2,round:5,action:move}],observations:[
      {offset:0,value:{round:4,k:'wait',s:scene(4)}},{offset:2,value:{round:5,k:'v3',s:scene(5)}}],
    result:{winner:1}}
  assert.equal(compare(one,structuredClone(one),0).votes.length,2)
  for(const change of [x=>x.observations[1].value.s.funds++,x=>x.observations[0].value.k='pair',
    x=>x.trace[1][2].kind='move',x=>x.result.winner=0]){
    const actual=structuredClone(one)
    change(actual)
    assert.throws(()=>compare(one,actual,0))
  }
})
