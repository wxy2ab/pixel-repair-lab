import test from 'node:test'
import assert from 'node:assert/strict'
import {stalled,diagnose,change} from '../scripts/mistvale-evolution-cairn-retry.mjs'
import {merge,totals,files} from '../scripts/mistvale-evolution-cairn-cycle.mjs'
import {allowance} from '../scripts/mistvale-evolution-cairn-duty.mjs'
import {observer} from '../scripts/mistvale-evolution-cairn-public.mjs'

test('the same escort is protected for a turn when a blind sortie competes with guarding',()=>{
  const u={id:2,hp:40,mp:5},t={side:1,goal:{}},s={round:10,fog:true}
  const b={s,lord:{},friends:[u]},roles=new Map([[2,9]])
  const r={attacks:[{damage:5,strikes:2}],reach:2,mp:5}
  const M={distance:()=>1,formation:()=>'line',v7Context:()=>({ranked:[t],line:[u],range:new Map([[u,r]])})}
  assert.equal(allowance(M,b,roles,4,true),0)
  b.friends.push({id:3})
  assert.equal(allowance(M,b,roles,4,true),1)
  b.direct=true
  assert.equal(allowance(M,b,roles,4,true),0)
  t.lord={hp:7}
  assert.equal(allowance(M,b,roles,4,false),4)
  delete t.lord
  s.round++
  assert.equal(allowance(M,b,roles,4,true),4)
})
test('retrospective triggers distinguish an idle player, a role conflict and an eliminated seat',()=>{
  const trace=[[1,6,{kind:'move'}],[0,7,{kind:'end'}],[1,7,{kind:'end'}],[1,8,{kind:'end'}]]
  const one={data:{trace,result:{rounds:22}},orders:[[],[]]}
  const lost={...stalled(one,1),timeout:true}
  assert.equal(lost.idle,2)
  assert.equal(diagnose([lost]),undefined)
  one.orders[1]=[{stage:'command/shelter',round:6,action:{id:2},why:'screen'},
    {stage:'command/sally',round:7,actor:2,seen:false}]
  const conflict=stalled(one,1)
  assert.deepEqual(diagnose([lost,conflict]).conflicts,[7])
  one.orders[1][1].seen=true
  assert.deepEqual(stalled(one,1).conflicts,[])
  assert.equal(diagnose([{...lost,idle:6}]).idle,6)
})
test('the selected seat must cause the first deviation, and the round must match',()=>{
  const a=[[0,4,{kind:'end'}],[1,4,{kind:'end'}]],b=[a[0],[1,4,{kind:'move'}]]
  assert.equal(change(a,a,1),null)
  assert.equal(change(a,b,1).offset,1)
  assert.throws(()=>change(a,b,0))
  assert.throws(()=>change(a,[a[0],[1,5,b[1][2]]],1))
})
const w={win:true,rounds:9,losses:2,hash:'a'},loss={...w,win:false,hash:'b'}
const row={i:1,index:70,players:2,seat:0,fog:'off',links:{base:'1',keep:'2'},results:{base:w,keep:loss}}
test('archive preserves nondominated wins and gives no credit for identical plays',()=>{
  const fast={...w,rounds:8,losses:3,hash:'c'}
  const a=merge(row,[{arm:'relay',link:'3',result:fast},{arm:'return',link:'4',result:w}])
  assert.equal(a.best.arm,'base')
  assert.equal(a.frontier.length,2)
  assert.equal(a.distinct,2)
  assert.equal(a.attempts,3)
  const b=merge(row,[{arm:'split',link:'5',result:{...fast,losses:2}}])
  assert.equal(b.best.arm,'retry/split')
  assert.equal(b.frontier.length,1)
  assert.ok(b.refined)
  assert.throws(()=>merge(row,[{arm:'scout',result:{...w,win:false}}]))
  assert.match(files([a,b])['逐席.csv'],/重建后分路/)
})
test('only a new physical seat counts towards coverage',()=>{
  const original={...row,results:{base:loss,keep:loss}}
  const p=merge(original),q=merge({...original,seat:1},[{arm:'scout',result:w},{arm:'split',result:w}])
  assert.deepEqual(totals([p,q]),{seats:2,base:0,initial:0,solved:1,refined:0,attempts:4,different:1,pending:1})
})
test('every seat sees neutral terrain and an off-board hidden chest only while deciding',()=>{
  const raw={w:2,h:1,layers:[{}],tiles:['.k'],fog:{mode:'all'},spawns:[],loot:[],economy:{},treasure:{x:1,y:0}}
  const M={mapOf:s=>M.scenarioMap(s),scenarioMap:()=>raw,moves:()=>[],wildUnits:()=>[],wildAt:()=>null,
    explored:(_,p)=>p.x===0,recruitTypes:()=>[]}
  const original=M.mapOf,mask=observer(M),v={side:0,ffaId:1,fog:true}
  try{
    const read=v=>{const m=M.mapOf(v);assert.deepEqual(m.tiles,['..']);assert.equal(m.treasure.x,-1)}
    const turn=mask.wrap(v=>{read(v);return {next(x){read(x);return {kind:'end'}}}})(v)
    assert.equal(M.mapOf(v),raw)
    assert.equal(turn.next(v).kind,'end')
    assert.equal(M.mapOf(v),raw)
  }finally{mask.close()}
  assert.equal(M.mapOf,original)
})
