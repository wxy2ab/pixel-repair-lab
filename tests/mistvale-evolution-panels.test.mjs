import assert from 'node:assert/strict'
import test from 'node:test'
import {schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {forkSeed,opponents} from '../scripts/mistvale-evolution-panels.mjs'

const panel=(stage,evalMaps=64)=>schedule({seed:1313,evalMaps},stage+8192,'arena')
const tight=({config:c})=>c.fog==='all'&&c.victory==='eliminate'&&
  ['actions','trade','build','train','craft'].every(k=>c.townLimits?.[k]===1)
const sides=t=>t.config.sides
const seat=t=>t.seat
const physical=t=>sides(t)+'/'+seat(t)
const stratum=t=>physical(t)+'/'+tight(t)
function balanced(rows,key){
  for(const [name,group] of Map.groupBy(rows,key)){
    const champion=group.filter(t=>t.rival==='champion').length
    const frozen=group.filter(t=>t.rival==='v1312').length
    assert.equal(champion+frozen,group.length)
    assert.ok(Math.abs(champion-frozen)<=1,'Imbalanced '+name+': '+champion+' vs '+frozen)
  }
}
test('Both opponents share the evaluation panel, each seat and each stress stratum',()=>{
  for(const stage of [1,2,5,10,17])for(const n of [1,7,8,23,31,63,64,65,128,257]){
    const result=opponents(panel(stage,n),stage)
    for(const key of [()=>'*',seat,physical,stratum])balanced(result,key)
    if(n===64){
      for(const key of [sides,tight,t=>sides(t)+'/'+tight(t)])balanced(result,key)
      assert.equal(result.filter(t=>t.rival==='champion').length,32)
    }
  }
})

test('Assignments use the schedule, independent of dispatch order and prior rival labels',()=>{
  const original=panel(3)
  const snapshot=structuredClone(original)
  const assigned=opponents(original,3)
  assert.deepEqual(original,snapshot)
  for(const [i,t] of assigned.entries()){
    assert.notEqual(t,original[i])
    assert.deepEqual(t,{...original[i],rival:t.rival})
  }
  const reversed=original.toReversed().map(t=>({...t,rival:'previous'}))
  assert.deepEqual(opponents(reversed,3),assigned.toReversed())
  assert.notDeepEqual(opponents(original,4),assigned)
  assert.deepEqual(opponents([],3),[])
  assert.throws(()=>opponents([...original,original[0]],3),/unique/)
  assert.throws(()=>opponents([{...original[0],seat:6}],3),/seat/)
})

test('Fork seeds use the whole model digest and stay in the training namespace',()=>{
  const digest='abcdef01'.repeat(8)
  assert.equal(forkSeed(digest),forkSeed(digest.toUpperCase()))
  const inputs=[digest,'0'.repeat(64),'f'.repeat(64),digest.slice(0,-1)+'0','0'+digest.slice(1)]
  const seeds=inputs.map(forkSeed)
  assert.equal(new Set(seeds).size,inputs.length)
  for(const seed of seeds){
    assert.ok(Number.isSafeInteger(seed)&&seed>=1&&seed<=2147483646)
    const [job]=schedule({seed,evalMaps:1},8193,'arena')
    assert.ok(job.config.seed>0&&job.config.seed<0x80000000)
  }
  for(const value of ['',digest.slice(1),digest+'a','x'.repeat(64),null])
    assert.throws(()=>forkSeed(value))
})
