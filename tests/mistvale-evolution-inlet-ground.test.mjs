import assert from 'node:assert/strict'
import test from 'node:test'
import {pair} from '../scripts/mistvale-evolution-inlet-ground-bank.mjs'
import {role,openTown} from '../scripts/mistvale-evolution-inlet-ground-policy.mjs'
import {pick,index,summarize,arms} from '../scripts/mistvale-evolution-inlet-ground-play.mjs'

const a={terrain:'a',shape:'many/mid/dense',density:.6}
const b={terrain:'b',shape:'dry/low/mixed',density:.4}
test('Contrasting layouts need distinct terrain, shape and an appreciable density difference',()=>{
  assert.deepEqual(pair(a,[a,b]),[b,a])
  for(const k of ['terrain','density','shape'])assert.throws(()=>pair(a,[a,{...b,[k]:a[k]}]))
  assert.throws(()=>pair(a,[a,{...b,density:.55}]))
})
test('Unrestricted recruitment uses the real budget and changes role with the formation',()=>{
  const M={distance:()=>1,income:()=>8,stats:u=>u,formation:u=>u.formation}
  const state={lord:{},friends:[],s:{gold:[17]}}
  assert.equal(role(M,state,'reserve'),null)
  assert.equal(role(M,state,'cover'),'defend')
  state.friends.push({formation:'armor'})
  assert.equal(role(M,state,'cover'),'support')
  state.friends.push({heal:2})
  assert.equal(role(M,state,'cover'),'ranged')
  state.s.gold[0]=20
  assert.equal(role(M,state,'reserve'),'ranged')
  assert.throws(()=>openTown('base','cover'))
})
const config={sides:2,victory:'leaders',mode:'war',size:4,fog:'partial',richness:3}
test('Paired selector cannot see seed, layout, or outcomes in the other economy',()=>{
  const m=pick([],config)
  assert.deepEqual(m,pick([],{...config,seed:7,terrain:'secret'}))
  assert.deepEqual(m,pick([{x:[1]}],config))
})
test('No double credit for identical reserve and cover traces. Preserve reversals between layouts',()=>{
  const model=pick([],config)
  const sample=(i,winner)=>{
    const rows=arms.map(arm=>{
      const win=arm===winner
      return {arm,link:arm,y:{hash:win?'x':'y',win,rounds:7,losses:4}}
    })
    return {index:index(i,{i,seat:1},rows),forks:{guild:true,line:null}}
  }
  const lo=sample(1,'guild-cover'),hi=sample(2,'guild-reserve')
  assert.equal(lo.index.record.traces.length,2)
  assert.equal(lo.index.record.attempts.filter(t=>t.weight).length,2)
  const report=summarize(model,[lo,hi])
  assert.deepEqual([report.guild_flip,report.guild_reserve,report.guild_cover,report.rescued],[1,1,1,2])
  assert.equal(report.variants,4)
})
