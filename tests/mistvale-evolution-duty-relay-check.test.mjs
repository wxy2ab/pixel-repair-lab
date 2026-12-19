import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {contrast,counts,dir,run} from '../scripts/mistvale-evolution-duty-relay-check.mjs'

function makePair(){
  const common=[[1,5,{kind:'end'}],[0,6,{kind:'end'}]]
  return [0,1].map(i=>({
    trace:[...structuredClone(common),[1,6,{kind:'move',id:i+1,x:1,y:2}]],
    events:[{round:5,offset:0,stage:'main'},...(i?[]:[{round:6,offset:2,stage:'regroup'}])],
    result:{winner:i}
  }))
}
test('A suppressed regroup can change play without a notification from the new role',()=>{
  const pair=makePair(),row=contrast(pair,6,1)
  assert.equal(row.cut,2)
  assert.deepEqual(row.first,{offset:2,parent:pair[0].trace[2],relay:pair[1].trace[2]})
  assert.deepEqual(row.parentStages,[{offset:2,stage:'regroup'}])
  assert.deepEqual(row.relayStages,[])
})
test('The entire shared prefix includes earlier seats of the switch round',()=>{
  for(const breakPrefix of [
    p=>p.trace[1][2].kind='attack',p=>p.events[0].stage='wing',p=>p.trace.pop()
  ]){
    const pair=makePair()
    breakPrefix(pair[1])
    assert.throws(()=>contrast(pair,6,1))
  }
})
test('No differences before a switch that the two games do not reach',()=>{
  const game=makePair()[0],copy=structuredClone(game)
  assert.equal(contrast([game,copy],7,1).cut,null)
  assert.equal(contrast([game,copy],6,1).first,null)
  copy.result.winner=1
  assert.throws(()=>contrast([game,copy],7,1))
})
test('Selection stream is excluded and loss of a parent win is counted',()=>{
  const pair=(stream,a,b)=>({stream,parent:{win:a},relay:{win:b},cut:12,first:{offset:13},relayStages:[]})
  assert.deepEqual(counts([pair(3,true,true),pair(0,false,true),pair(1,true,false),pair(2,false,false)]),
    {pairs:3,parent:2,relay:1,gained:0,lost:1,both:1,neither:1,reached:3,changed:3,newRoleOrders:0})
})
test('Sealed 8-90 pair matches the direct flank parent and the pass-1 script',
  {skip:!existsSync(join(dir,'summary.json'))},async()=>{
    const {plan,rows,mechanism:m,summary}=await run({verify:true})
    assert.equal(plan.parent,1)
    assert.deepEqual(plan.scripts,[[{start:1,role:'flank'}],[{start:1,role:'flank'},{start:6,role:'first'}]])
    assert.deepEqual(rows.map(t=>t.stream),[0,1,2,3,4,5,6,7,8])
    assert.ok(rows.every(r=>r.cut===186&&r.first.offset===186))
    assert.equal(rows[0].parentStages[0].stage,'regroup')
    assert.equal(rows[0].relayStages.length,0)
    assert.ok(rows[0].relay.win&&!rows[0].parent.win)
    const hits=t=>t.attacks.filter(h=>h.seat===m.seat&&h.round===m.round)
      .map(h=>[h.attacker.id,h.target.id,h.target.hp,h.targetHP])
    assert.deepEqual(hits(m.parent),[[9,6,26,6]])
    assert.deepEqual(hits(m.relay),[[11,6,26,0]])
    assert.deepEqual(summary.shifted,{pairs:8,parent:4,relay:2,gained:0,lost:2,both:2,
      neither:4,reached:8,changed:8,newRoleOrders:1})
  })
