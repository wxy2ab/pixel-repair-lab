import test from 'node:test'
import assert from 'node:assert/strict'
import {parts} from '../scripts/mistvale-evolution-pivot-route-layer-policy.mjs'
import {select} from '../scripts/mistvale-evolution-pivot-route-layer-games.mjs'
import {coverage} from '../scripts/mistvale-evolution-pivot-route-layer-archive.mjs'

test('intercept, recall and extension ablate exactly one or both controls',()=>{
  const base={fork:false,shoot:false,move:false,extra:4}
  assert.deepEqual(parts('plain'),base)
  assert.deepEqual(parts('intercept'),{...base,shoot:true})
  assert.deepEqual(parts('recall'),{...base,move:true})
  assert.deepEqual(parts('extend'),{...base,move:true,shoot:true,extra:5})
  assert.deepEqual(parts('linked'),{...base,move:true,shoot:true,fork:true})
  assert.throws(()=>parts('missing'))
})
test('only pursue newly triggered losses and keep all ablations of the original wins',()=>{
  const row=(id,former,release,win)=>({id,former,release,link:id+'-link',score:{win}})
  const xs=[row('a',null,null,false),row('b',null,5,false),row('c',3,4,false),row('d',null,4,true)]
  const ys=[row('e',4,null,false),row('f',7,null,true)]
  const selected=select(xs,ys)
  assert.deepEqual(selected.map(t=>t.id),['b','f','f','f','f'])
  assert.deepEqual(selected.map(t=>t.k),['linked','plain','intercept','recall','extend'])
  assert.equal(selected[0].link,'b-link')
})
test('deduplicate ablation wins and distinguish reused native game objects',()=>{
  const item=(id,hash,win,same)=>({id,terrain:'m',score:{hash,win,actions:10},same,repairs:0})
  const s=coverage([item('a','h',true,false),item('a','h',true,true),
    item('a','i',false),item('b','j',true)])
  assert.deepEqual(s,{maps:1,seats:2,trials:4,wins:3,rescued:2,distinct:3,matchesWard:1,repairs:0,actions:40})
})
