import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {choose,root} from '../scripts/mistvale-evolution-inlet-hex-wing.mjs'
import {wingProgress} from '../scripts/mistvale-evolution-inlet-hex-status.mjs'

test('staging responds to failed contact and experiments never recycle a schedule',()=>{
  const outcome=(hits,foe,q={at:8,start:5,fastHit:true,flank:0})=>({y:{losses:1},hits,foe,arm:q.name,q})
  const past=[outcome(0,54)],history=[]
  const next=()=>choose(past,history)
  const expected=['distance','support','finish']
  for(let i=0;i<8;i++){
    const q=next()
    assert.equal(q.reason,expected[Math.min(i,2)])
    history.push(outcome(2,i?19:48,q))
  }
  assert.equal(new Set(history.map(t=>t.arm)).size,8)
  assert.throws(next)
})
test('all completed retries link back to the same 90-seat archive',()=>{
  const plan=get(root,'plan'),d=get(join(home,'hex-status'),plan.snapshot)
  assert.equal(digest(d),plan.snapshot)
  const s=wingProgress(d)
  assert.ok(s.pass>=1&&s.pass<=8)
  assert.equal(s.solved+s.remaining.length,96)
  assert.equal(s.solved,90+s.gains.length)
  assert.ok(s.tries<=6*s.pass)
})
