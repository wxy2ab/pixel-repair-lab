import test from 'node:test'
import assert from 'node:assert/strict'
import {read,frozen} from '../scripts/mistvale-evolution-inlet-advance-web-frozen.mjs'
import {offline} from '../scripts/mistvale-evolution-inlet-advance-web-replay.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {choose} from '../scripts/mistvale-evolution-inlet-advance-value.mjs'

test('frozen controller exposes both local factories without training records',async()=>{
  const {js,ticket}=await frozen(true),{payload,rows}=read(),api=offline(js)
  assert.deepEqual(Object.keys(api).sort(),['choose','launch','player'])
  assert.ok(Object.isFrozen(api))
  assert.deepEqual(Object.keys(payload.heads),['hazard','player'])
  assert.deepEqual(Object.keys(payload.heads.hazard.old),['weights','intercept'])
  assert.equal(ticket.model,digest(payload.model))
  const arms=rows.map(t=>api.choose(t.trigger.x))
  assert.deepEqual(arms,rows.map(t=>choose(payload.model,t.trigger.x)))
  assert.equal(arms.filter(t=>t!=='base').length,11)
  for(const start of [api.player,api.launch]){
    const begin=start({},{},()=>({next:()=>({kind:'end'})}),assert.fail)
    assert.deepEqual(begin({config:{sides:3},round:5}).next(),{kind:'end'})
  }
})
test('offline replay and Chromium use the same sealed parameters and 91 opportunities',async()=>{
  const {ticket,dist}=await frozen(true),r=get(dist,'replay'),b=get(dist,'browser')
  assert.deepEqual([r.key,b.key,r.arms,r.n,b.n,b.requests,b.online],[ticket.key,ticket.key,b.choices,91,91,0,false])
  assert.deepEqual(r.totals.map(t=>[t.kind,t.selected,t.acted,t.commands,t.checked]),
    [['launch',9,7,198,681],['player',11,5,80,1146]])
  const frames=r.receipts.filter(t=>t.commands)
  assert.equal(frames.length,12)
  assert.deepEqual(b.commands.map(t=>[t.kind,t.i,t.seat,t.arm,t.action.kind]),
    frames.map(t=>[t.kind,t.i,t.seat,t.arm,t.kinds[0]]))
})
