import test from 'node:test'
import assert from 'node:assert/strict'
import {policy} from '../scripts/mistvale-evolution-entry-reserve.mjs'
import {winners} from '../scripts/mistvale-evolution-entry-book.mjs'

const keep={name:'keep',x:{turn:5}}
const hero=[keep,{name:'hireHero',x:{power:25,hp:25,reach:1,heal:0,price:20}},
  {name:'hireHero',x:{power:20,hp:28,reach:4,heal:2,price:16}}]
test('Economic replay edits only a matching opportunity from turn five and stops after two edits',()=>{
  const choose=policy('hero')
  assert.equal(choose('edit-army',hero),0)
  assert.equal(choose('edit-hireHero',[{x:{turn:4}},...hero.slice(1)]),0)
  assert.equal(choose('edit-hireHero',[keep]),0)
  assert.deepEqual([1,2,3].map(()=>choose('edit-hireHero',hero)),[2,2,0])
  assert.throws(()=>policy('unavailable'))
})
test('Alternative recruitment, upgrade and coordination decisions use the available menu',()=>{
  const menu=[keep,...['guard','speed','other'].map((name,j)=>({name,x:{cost:12,reach:j+1,power:12,heal:0}}))]
  assert.equal(policy('guard')('edit-army',menu),1)
  assert.equal(policy('speed')('edit-army',menu),2)
  assert.equal(policy('ranged')('edit-army',menu),3)
  assert.equal(policy('upgrade')('edit-upgrade',[keep,{name:'upgrade'},{name:'branch'}]),2)
  assert.equal(policy('concentrate')('edit-axis',[keep,{name:'redirect'}]),0)
})
test('A successful witness is retained over a faster defeat and improved only by quality',()=>{
  const o=(rounds,losses,actions,win=true)=>({result:{rounds,losses,actions,win}})
  const old=o(8,2,25),next=o(8,1,25),shorter=o(7,3,31),lost=o(5,1,17,false)
  const list=[lost,old,next,shorter]
  assert.deepEqual(winners(list),[shorter,next,old])
  assert.equal(list.length,4)
  assert.equal(list[0],lost)
})
