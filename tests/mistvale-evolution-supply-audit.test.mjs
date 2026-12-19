import test from 'node:test'
import assert from 'node:assert/strict'
import {after,follow,stats} from '../scripts/mistvale-evolution-supply-audit.mjs'

const recruit={kind:'recruit',type:'archer',x:2,y:3}
const hero={kind:'hireHero',hero:'guard'}
const craft={kind:'economy',op:'craft',type:'tailwind'}
const line=(first,next)=>[[0,4,hero],[1,5,first],[1,5,next],[0,6,craft],[1,6,{kind:'move'}],
  [1,7,{kind:'end'}],[1,8,hero]]
const base={trace:line(recruit,hero)}
const row={id:'x',seat:1,round:5,offset:1,original:recruit}
const attempt={mode:'hero',arm:0,action:hero,result:{win:false,hash:'a'}}
test('same buying basket despite another cell and order is distinct from a lasting substitution',()=>{
  const reordered=follow({base},row,attempt,{trace:line(hero,{...recruit,x:5})})
  assert.equal(reordered.returned,5)
  assert.equal(reordered.sameBasket,true)
  assert.equal(reordered.changed.turns,3)
  assert.equal(reordered.changed.orders.length,2)
  const redirected=follow({base},row,attempt,{trace:line(hero,craft)})
  assert.equal(redirected.returned,null)
  assert.equal(redirected.sameBasket,false)
  assert.equal(stats([reordered,redirected]).resumed,1)
})
test('a crafted supply is only credited as used for a later action by this seat',()=>{
  const use={kind:'use',item:'tailwind',id:2}
  const trace=line(craft,hero)
  trace.push([0,9,use])
  const supply={...attempt,mode:'stock',action:craft}
  assert.equal(follow({base},row,supply,{trace}).used,null)
  trace.push([1,9,use])
  assert.equal(follow({base},row,supply,{trace}).used,9)
  assert.equal(after(trace,1,1,5).turns,3)
})
test('late losses with fewer than three turns are marked as censored',()=>{
  const changed=follow({base},row,attempt,{trace:[[0,4,hero],[1,5,hero]]})
  assert.equal(stats([changed]).truncated,1)
})
