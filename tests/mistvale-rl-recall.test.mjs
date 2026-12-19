import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {random,sample} from '../scripts/mistvale-rl-menu.mjs'
import {meter,probability,summary} from '../scripts/mistvale-rl-recall.mjs'

const end={kind:'end'},attack={kind:'attack',id:2,target:1}
const moves=Array.from({length:4},(_,x)=>({kind:'move',x,y:3,id:1,z:0}))
const menu=[end,...moves,attack]

test('inclusion probability accounts for class quota and uniform remainder',()=>{
  assert.equal(probability(menu,moves[1],4),.5)
  assert.equal(probability(menu,moves[0],3),.25)
  assert.equal(probability(menu,attack,4),1)
  assert.equal(probability(menu,attack,2),0)
  assert.equal(probability(menu,undefined,4),0)
  for(let cap=2;cap<=6;cap++){
    assert.equal(probability(menu,end,cap),1)
    assert.equal(menu.reduce((a,b)=>a+probability(menu,b,cap),0),cap)
  }
})

test('unassisted proposals are independent of the reconstructed BC stream',()=>{
  const counter=meter(881,3),pure=random(881),bc=random(881),hash=createHash('sha256')
  let hits=0
  for(let i=0;i<30;i++){
    const target=i===3?{kind:'economy',op:'buy',type:'wood'}:moves[2]
    const guessed=sample(menu,pure,3)
    hits+=Number(guessed.includes(target))
    if(i!==3){
      const options=sample(menu,bc,3,target)
      hash.update(JSON.stringify([i,1,2,menu.length,options.indexOf(target),options])+'\n')
    }
    const {z,...a}=target
    counter.step(menu,a,i,1,2)
  }
  counter.step([end],end,30,1,2)
  const row=counter.finish()
  assert.equal(row.menus,hash.digest('hex'))
  assert.equal(row.all.natural,hits+1)
  assert.equal(row.kinds.move.expected,29/4)
  assert.ok(row.kinds.move.forced>0&&row.kinds.move.forced<29)
  assert.equal(row.ops.buy.missing,1)
  assert.equal(row.kinds.end.emitted,0)
  assert.equal(row.kinds.end.forcedRate,null)
  const single=meter(34,3)
  single.step(menu,attack,1,1,1)
  const combined=summary([row,single.finish()])
  assert.equal(combined.all.fullRate,31/32)
  assert.equal(combined.all.naturalRate,(hits+2)/32)
  assert.equal(combined.all.forcedRate,row.all.forced/30)
})
