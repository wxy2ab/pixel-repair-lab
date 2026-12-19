import {test} from 'node:test'
import assert from 'node:assert/strict'
import {track} from '../scripts/mistvale-evolution-tideline-hit-redirect.mjs'
import {windows,selectParent,combine} from '../scripts/mistvale-evolution-tideline-hit-follow.mjs'

test('react at the next order after the visible target disappears, without scripting any earlier move',()=>{
  const live={round:5,units:[{id:7,side:2,type:'leader',hp:50}]}
  const attack={kind:'attack',id:3,target:7}
  let swaps=0
  const start=track({v4Visible:v=>v},()=>({next:()=>attack}),(retired,round)=>{
    assert.deepEqual([...retired],[2])
    assert.equal(round,5)
    swaps++
    return ()=>({next:()=>({kind:'end'})})
  })
  const d=start(live)
  assert.equal(d.next(live),attack)
  assert.equal(d.next(live),attack)
  assert.equal(swaps,0)
  assert.equal(d.next({round:5,units:[]}).kind,'end')
  assert.equal(swaps,1)
})

test('additional budget goes to pending seats and a redirect requires an unfinished kill line',()=>{
  const make=(n,kills,win=false)=>({n,arm:'arm'+n,report:{kills,alive:8},result:{win,rounds:10,losses:2}})
  const a=make(1,0),b=make(2,1),c=make(3,2),winner=make(4,2,true)
  assert.equal(windows.length,2)
  assert.equal(selectParent([a]),null)
  assert.equal(selectParent([a,b,c]),c)
  assert.equal(selectParent([b,c,winner]),null)
  const solved={idx:0,paid:[a,b,c,winner],first:4,best:4}
  const extra=[make(5,0),make(6,0),{...make(7,3,true),parent:c.arm}]
  const rows=combine([solved,{idx:1,paid:[a,b,c,make(4,1)]}],new Map([[1,extra]]))
  assert.equal(rows[0],solved)
  assert.equal(rows[1].first,7)
  assert.equal(rows[1].best,7)
})
