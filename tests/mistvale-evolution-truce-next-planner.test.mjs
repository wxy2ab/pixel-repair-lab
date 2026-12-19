import assert from 'node:assert/strict'
import test from 'node:test'
import {extend,proposal,groups} from '../scripts/mistvale-evolution-truce-next-raid.mjs'
import {stats} from '../scripts/mistvale-evolution-truce-next-audit.mjs'
import {count} from '../scripts/mistvale-evolution-truce-next-review.mjs'
test('the two starts use identical settings per flank',()=>{
  const p=groups.dash.map((row,i)=>proposal(row,i,'dash'))
  assert.deepEqual(p.map(t=>t.start),[18,18,19,19])
  assert.deepEqual(p[0].spec,p[2].spec)
  assert.deepEqual(p[1].spec,p[3].spec)
  assert.equal(p[0].spec.flank,-p[1].spec.flank)
})
test('march does not spend twice, move attackers again, or count a bystander',()=>{
  const us=[{id:1,acted:true,mp:5},{id:2,mp:2},{id:3,mp:3}]
  const c={units:us,range:new Map(us.map(t=>[t,{reach:2}]))}
  const M={distance:()=>7,commandTypes:{march:{cost:2}},recipients:(s,id)=>us.filter(t=>t.id===id)}
  const s={commands:[{used:false,points:2}]}
  assert.equal(extend(M,s,c,{},new Set([1])),undefined)
  const team=new Set([1,2])
  assert.deepEqual(extend(M,s,c,{},team),{kind:'order',order:'march',id:2})
  s.commands[0].used=true
  assert.equal(extend(M,s,c,{},team),undefined)
  s.commands[0]={used:false,points:1}
  assert.equal(extend(M,s,c,{},team),undefined)
})
test('a timeout after the controlled seat has been eliminated is kept separate',()=>{
  const a={hash:'abc',timeout:true,alive:false,out:24,attempt:[[0]],kill:[]}
  const t=stats([a,a,{...a,hash:'def',alive:true,out:null,kill:[[0]]}])
  assert.deepEqual(t,{n:3,unique:2,timeout:3,survivingTimeout:1,attack:3,kill:1,latest:24})
})
test('crafting and consuming an item are counted as distinct commands',()=>{
  const cmd={kind:'use',item:'tailwind'}
  assert.deepEqual(count([[1,18,cmd],[0,17,cmd],[0,18,cmd],[0,18,cmd],
    [0,18,{kind:'economy',op:'craft',type:'tailwind'}]],0,18),
    {'use/tailwind':2,'economy/craft/tailwind':1})
})
