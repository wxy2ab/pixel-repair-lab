import test from 'node:test'
import assert from 'node:assert/strict'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {readIndex,replay} from '../scripts/mistvale-evolution-inlet-bastion-index.mjs'
import {setup,statistics,observations} from '../scripts/mistvale-evolution-inlet-bastion-lord-follow.mjs'
import {native,check} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

test('register all later SEARCH seats without selecting on outcome',()=>{
  const {plan,key,dir}=setup()
  assert.equal(digest(get(dir,'plan')),key)
  assert.deepEqual(plan.roster.map(t=>t.b),[3,4,5,6])
  const maps=plan.roster.flatMap(t=>t.maps)
  assert.equal(new Set(maps.map(m=>m.terrain)).size,32)
  assert.equal(maps.flatMap(m=>m.seats).length,64)
  assert.ok(maps.every(t=>!('win' in t)&&t.config.seed<0x80000000))
  assert.equal(plan.diagnostic.reference.seats,7)
  assert.equal(statistics([]).seats,0)
})
test('counts reused games once, distinguishes aliases, gains, losses and timeouts',()=>{
  const base={hash:'original',win:false,timeout:false}
  const won={hash:'a',win:true,timeout:false},late={hash:'b',win:false,timeout:true}
  const arm=(y,n=0)=>({y,reused:n===0,paid:Array(n).fill('ok')})
  const result=statistics([
    {trigger:null,base,vigor:arm(base),'vigor-temper':arm(base)},
    {trigger:{},base,vigor:arm(won,1),'vigor-temper':arm(won,1)},
    {trigger:{},base:won,vigor:arm(late,1),'vigor-temper':arm(base,2)}
  ])
  assert.deepEqual([result.seats,result.triggered,result.novel],[3,2,3])
  assert.deepEqual(result.vigor,{trials:3,reused:1,trained:2,tempered:0,wins:1,gained:1,lost:1,
    timeouts:1,newTimeout:1,clearedTimeout:0})
  assert.equal(result['vigor-temper'].tempered,1)
})
test('first public quote matches the known intervention and stays silent on a second map',()=>{
  const {seat}=readIndex(2),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const [i,s,expected] of [[432939,1,8],[432906,0,null]]){
      const t=seat(i,s),base=replay(t,t.attempts[0])
      assert.equal(check(M,t.map,base,null).repairs,0)
      const quotes=observations(M,mask,t.map,base.data)[s]
      const trigger=quotes.find(t=>t.value.action)
      assert.equal(trigger?.value.round??null,expected)
      if(expected){
        assert.equal(trigger.value.action.type,'vigor')
        assert.deepEqual(trigger.value.cost,{stone:3,gem:1})
        assert.equal(trigger.value.x.hp,48)
      }
    }
  }finally{mask.close();undo()}
})
