import test from 'node:test'
import assert from 'node:assert/strict'
import {branch,unresolved} from '../scripts/mistvale-evolution-mandate-reopen.mjs'
import {verifyChain} from '../scripts/mistvale-evolution-mandate-chain-archive.mjs'

test('map-level failure needs all seats and all continuations',()=>{
  const pair=[0,1].map(seat=>({key:'a',seat,players:2,games:[{win:false},{win:false}]}))
  assert.deepEqual(unresolved(pair),[pair])
  assert.throws(()=>unresolved(pair.slice(0,1)))
  assert.throws(()=>unresolved([pair[0],pair[0]]))
  pair[1].games[1].win=true
  assert.deepEqual(unresolved(pair),[])
})
test('the next mutation may keep a previously winning purchase and change a later one',()=>{
  const m=round=>({choice:0,round,kind:'edit-army',plans:['keep','guard','speed'].map(name=>({name}))})
  const parent={menus:[m(1),m(2)]}
  const a=branch(parent,new Set())
  assert.deepEqual(a.edits,[[0,1]])
  assert.notEqual(branch(parent,new Set([a.code])).code,a.code)
  parent.menus[0].choice=1
  assert.deepEqual(branch(parent,new Set([a.code])).edits,[[0,1],[1,1]])
})
test('archive keeps the exact purchase controls and requires a genuine later intervention',()=>{
  const previous={remaining:['id']},ref={id:'id',j:1,seat:0,players:2,base:'b',terrain:'t',combat:1,
    first:3,local:0,arm:0,mode:'supply-hero',link:'a',result:{win:false}}
  const source={attempts:[ref]},a={...ref,control:'a',link:'b',mode:'chain-supply-hero',file:'f',orders:1}
  verifyChain(previous,source,[a])
  assert.throws(()=>verifyChain(previous,source,[{...a,combat:2}]))
  assert.throws(()=>verifyChain(previous,source,[{...a,result:{win:true}}]))
  assert.throws(()=>verifyChain(previous,source,[{...a,orders:2,formation:{offset:3}}]))
  verifyChain(previous,source,[{...a,orders:2,formation:{offset:4},result:{win:true}}])
})
