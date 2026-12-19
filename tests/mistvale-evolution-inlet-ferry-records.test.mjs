import {test} from 'node:test'
import assert from 'node:assert/strict'
import {paired} from '../scripts/mistvale-evolution-inlet-ferry-examples.mjs'
import {actions} from '../scripts/mistvale-evolution-inlet-ferry-lineup.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root as vault} from '../scripts/mistvale-evolution-inlet-ferry-vault.mjs'
import {root as proof,cases} from '../scripts/mistvale-evolution-inlet-ferry-proof.mjs'
import {strict} from '../scripts/mistvale-evolution-inlet-contact-model.mjs'
const eq=assert.deepEqual
test('only current public inputs enter the examples, duplicates share weight and no-change has none',()=>{
  const state={stock:.5},b={win:false,hash:'old',timeout:false}
  const trials=Object.fromEntries(actions.map(({name},j)=>[name,
    {seal:j,y:j>1?b:{hash:'one',win:true,rounds:7,losses:2,timeout:false}}]))
  const r=paired({i:43,seat:0,terrain:'example',x:{1:state,4:state,6:state},b,trials})
  eq(r.targets.map(t=>t.weight),actions.map((_,j)=>j<2 ? .5 : 0))
  eq(Object.keys(r.input[0]),['round','choice','x'])
  eq(r.targets[0].delta,1)
  eq(r.targets[0].rounds,null)
  eq(r.targets[0].losses,null)
})
test('the four pilot repairs preserve the other 28 seats and all 314 training records',()=>{
  const s=get(vault,'summary'),rows=get(vault,'rows'),records=get(vault,'records')
  eq([s.rows,s.records,s.count],[digest(rows),digest(records),314])
  eq(s.rescued.map(t=>[t.i,t.keep[0].y.rounds,t.keep[0].y.losses]),[[7341,14,0],[7236,9,0],[7254,8,3],[7296,6,0]])
  eq(s.rescued.reduce((v,t)=>v+t.unique,0),310)
  eq(new Set(rows.map(t=>t.i+'/'+t.seat)).size,32)
  assert.ok(rows.every(t=>t.y.win&&t.link))
})
test('native search pays for every suffix and cannot read results after truncation',()=>{
  const {stats}=get(proof,'summary')
  eq(stats.map(t=>[t.i,t.seat]),cases)
  for(const t of stats){
    const item=get(proof,t.i+'-'+t.seat)
    eq(digest(item),t.hash)
    eq(item.prefix.length+item.branches.reduce((n,b)=>n+b.trace.length,0),t.spent)
    assert.ok(t.spent<=t.limit)
    const wins=t.best.map(k=>item.branches.find(t=>t.name===k).y)
    assert.ok(wins.every((y,j)=>j===0?y.win:strict(wins[j-1],y)))
    for(const b of item.branches.filter(b=>!b.result)){
      eq(b.trace.length,b.room)
      assert.ok(!('y' in b))
    }
  }
})
