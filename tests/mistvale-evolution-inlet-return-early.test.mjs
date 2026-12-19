import assert from 'node:assert/strict'
import test from 'node:test'
import {routes} from '../scripts/mistvale-evolution-tideline-growth.mjs'
import {compare,early,earlyRoute} from '../scripts/mistvale-evolution-inlet-return-early.mjs'

test('only the last investment round changes and V13.12 receives the live R5 position',()=>{
  assert.equal(routes.caravan.until,9)
  assert.deepEqual(earlyRoute,{...routes.caravan,until:4})
  const M={townLimits:()=>({actions:1})}
  const s={round:5},fallback={next:()=>({kind:'end'})}
  const driver=early(M,null,v=>{assert.equal(v,s);return fallback},assert.fail)
  assert.notEqual(driver({round:4}),fallback)
  assert.equal(driver(s),fallback)
})

test('paired counting preserves reversals and distinguishes dead seats at the cap',()=>{
  const row=(win,prior,hash,out,hp,late)=>{
    const result={win:prior,hash:'same',timeout:false}
    const old=Object.fromEntries(['base','foundry','caravan','field'].map(k=>[k,{result}]))
    return {result:{win,hash,timeout:!win},old,out,hp,late}
  }
  const rows=[row(true,false,'new',null,30,4),row(false,true,'lost',7,0,0),
    row(false,false,'same',null,20,4),row(false,false,'ended',null,40,0)]
  const s=compare(rows)
  assert.deepEqual(s.ref.caravan,{wins:1,timeouts:0,changed:3,gained:1,lost:1})
  assert.deepEqual([s.games,s.wins,s.timeouts,s.eliminatedAtCap,s.attackingAtCap],[4,1,3,1,1])
})
