import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rank,sweep,options} from '../scripts/mistvale-evolution-inlet-sweep-policy.mjs'
import {boards} from '../scripts/mistvale-evolution-inlet-sweep.mjs'
import {summary} from '../scripts/mistvale-evolution-inlet-sweep-audit.mjs'

const route=(side,priority,doses,lord)=>({t:{side,lord},priority,shooters:[{doses:1},{doses}]})
test('twin and formation approaches have different supply budgets',()=>{
  const a=route(1,12,3),b=route(2,6,0),routes=[a,b]
  assert.equal(rank(routes,new Set(),null,options.needle),a)
  assert.equal(rank(routes,new Set(),null,options.torrent),b)
  assert.equal(rank(routes,new Set(),1,options.torrent),a)
  assert.deepEqual(routes,[a,b])
})
test('a stale retirement hint never excludes a newly visible lord',()=>{
  const lost=route(1,40,0),seen=route(1,40,0,{id:4}),others=route(2,10,0)
  assert.equal(rank([lost,others],new Set([1]),1,options.needle),others)
  assert.equal(rank([seen,others],new Set([1]),1,options.needle),seen)
  assert.equal(rank([lost],new Set([1]),1,options.needle),undefined)
})
test('irrelevant rules, capped towns and inactive turns have no declared action or private input',()=>{
  const M={v11Orders:{},townLimits:v=>({actions:v.limited}),moves(){},routes(){},explored(){}}
  const fail=()=>assert.fail('No intervention here')
  const view=(victory,round,limited=0)=>({config:{victory,get seed(){throw Error('seed')}},get rng(){throw Error('rng')},round,limited})
  for(const q of Object.values(options)){
    const play=sweep(M,{notify:fail},v=>v,fail,q)
    for(const v of [view('leaders',7),view('eliminate',7,2),view('eliminate',q.start-1),view('eliminate',q.stop+1)])
      assert.equal(play(v),v)
  }
})
test('all three training batches rotate exactly 54 seats with no cap or development seed',()=>{
  const maps=boards()
  assert.equal(maps.flatMap(t=>t.seats).length,54)
  assert.ok(maps.every(m=>m.config.victory==='eliminate'&&!m.config.townLimits?.actions&&m.config.seed<0x80000000))
})
test('removing a lord does not count as a win in an elimination match',()=>{
  const result=summary([{win:false,hits:[{left:0,round:7,target:4}],firstLord:7,first:7,recruit:0,losses:1,rounds:13,moves:0}])
  assert.equal(result.wins,0)
  assert.equal(result.killed,1)
  assert.equal(result.killAndLose,1)
  assert.equal(result.firedBySeven,1)
})
