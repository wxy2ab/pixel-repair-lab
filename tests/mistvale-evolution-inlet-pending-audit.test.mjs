import test from 'node:test'
import assert from 'node:assert/strict'
import {evidence,problem,propose,choose} from '../scripts/mistvale-evolution-inlet-pending-audit-rank.mjs'

function row(...choices){
  const attempts=[['base',0],...choices].map(([label,hash,stream='grid'])=>({stream,label,hash,page:1}))
  return {attempts,traces:[...new Set(attempts.map(t=>t.hash))].map(hash=>({hash}))}
}
test('aliases and a relabelled base cannot supply evidence for a second implementation',()=>{
  assert.equal(evidence(row(['guild',0],['line',0])).level,'unchanged')
  assert.equal(evidence(row(['guild',1],['line',1])).level,'thin')
  assert.equal(evidence(row(['line',1],['line',2])).level,'thin')
})
test('two families require four non-baseline disjoint paths, even when intervening twice',()=>{
  const a=[['line',1],['guild',2],['caravan',2],['foundry',4]]
  assert.equal(evidence(row(...a)).level,'one-family')
  const strong=evidence(row(...a,['caravan',3,'gap-retry']))
  assert.equal(strong.level,'two-families')
  assert.equal(new Set(strong.proof.flatMap(t=>t.paths).map(t=>t.hash)).size,4)
})
test('candidate pair respects town limits and already attempted labels',()=>{
  assert.deepEqual(propose(row(),false,'timeout'),['rush','volley'])
  assert.deepEqual(propose(row(),true,'early'),['line-cover','line-reserve'])
  assert.deepEqual(propose(row(['screen',1]),true,'loss'),['focus','early'])
  assert.deepEqual(propose(row(['finish',1]),false,'loss'),['advance','rotate'])
})
test('a quick full game is not proof of a specific leader death',()=>{
  assert.equal(problem([{rounds:12},{rounds:18}],'leaders'),'early')
  assert.equal(problem([{rounds:12},{rounds:18}],'eliminate'),'loss')
  assert.equal(problem([{rounds:12},{timeout:true}],'leaders'),'timeout')
  assert.throws(()=>problem([{win:true}],'leaders'))
})
test('reserve seats and terrain, balance groups and never refill from a busy map',()=>{
  const r=(i,group,extra={})=>({i,seat:0,map:{terrain:'t'+i},group,arms:['rush','volley'],
    evidence:{level:'one-family'},unique:4,problem:'loss',blocked:[],sharedMap:false,...extra})
  const rows=[r(1,'a'),r(1,'a',{seat:1}),r(2,'a'),r(3,'b'),r(4,'c',{blocked:['p']}),
    r(5,'d',{sharedMap:true}),r(6,'a',{map:{terrain:'t1'}}),r(7,'a',{arms:[]})]
  assert.deepEqual(choose(rows,7).map(t=>t.i),[1,3,2])
  assert.deepEqual(choose(rows,7,{reserved:[r(1,'a')]}).map(t=>t.i),[2,3])
  assert.deepEqual(choose(rows,7,{allowSharedMap:true}).map(t=>t.i),[1,3,5,2])
})
