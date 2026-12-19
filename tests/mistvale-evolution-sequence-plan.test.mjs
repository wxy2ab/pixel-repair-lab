import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {input} from '../scripts/mistvale-evolution-council-games.mjs'
import {baseline} from '../scripts/mistvale-evolution-pivot-source.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {book,locate} from '../scripts/mistvale-evolution-sequence-source.mjs'
import {shortlist,branches,remaining} from '../scripts/mistvale-evolution-sequence-plan.mjs'
import {equivalent} from '../scripts/mistvale-evolution-sequence-driver.mjs'
import {features,order,learn,select,portable,better} from '../scripts/mistvale-evolution-sequence-learn.mjs'
const M=runtime(),db=book(33)
const t=db.rows.find(t=>t.i===1196&&t.seat===0)
test('retain a constrained shooter and another target at the beam boundary',()=>{
  const rows=[[3,4,10],[3,4,9],[5,4,8],[3,6,7]].map(([id,target,score])=>({id,target,score}))
  assert.deepEqual(shortlist(rows,3),[rows[0],rows[2],rows[3]])
  assert.equal(remaining(24,16,.5),16)
})
test('lethal, counter-lethal and survival projections give a unit only one action',()=>{
  const s={side:0,config:{},units:[{id:2,hp:10,mp:2,side:0},{id:3,hp:12,side:1}],rng:5}
  const q={id:2,target:3,p:{x:2,y:1,cost:1},odds:{dealt:8,kill:.5,loss:.2,taken:4,revive:0,enemyRevive:0}}
  const before=structuredClone(s),a=branches(M,s,q)
  assert.deepEqual(s,before)
  assert.ok(a.every(t=>!('rng' in t.state)))
  assert.deepEqual(a.find(t=>t.event==='kill').state.units.map(u=>u.id),[2])
  assert.deepEqual(a.find(t=>t.event==='loss').state.units.map(u=>u.id),[3])
  const [actor,foe]=a.find(t=>t.event==='live').state.units
  assert.deepEqual([actor.mp,actor.acted,actor.x,actor.y,foe.hp],[0,true,2,1,8])
  assert.ok(Math.abs(a.reduce((sum,t)=>sum+t.prob,0)-1)<1e-8)
})
test('revive consumes the feather and leader rout removes only that army',()=>{
  const stub={stats:()=>({hp:21}),mapOf:()=>({rules:{victory:'leaders'}})}
  const s={side:0,config:{},units:[{id:2,hp:10,mp:2,side:0},{id:3,hp:12,side:1,type:'leader',gear:'phoenix'},
    {id:4,hp:12,side:1},{id:5,hp:16,side:2}]}
  const q={id:2,target:3,p:{hold:true,cost:0},odds:{dealt:12,kill:0,loss:0,taken:0,revive:0,enemyRevive:1}}
  const u=branches(stub,s,q)[0].state.units[1]
  assert.equal(u.hp,11)
  assert.ok(!('gear' in u))
  delete s.units[1].gear
  q.odds.enemyRevive=0;q.odds.kill=1
  assert.deepEqual(branches(stub,s,q)[0].state.units.map(t=>t.id),[2,5])
})
test('identical moves keep command queues but another weapon never does',()=>{
  const move={kind:'move',id:4,x:1,y:2},shot={kind:'attack',id:3,target:9,attack:0}
  assert.equal(equivalent(move,{...move,z:0}),true)
  assert.equal(equivalent(shot,{...shot,attack:1}),false)
  assert.equal(equivalent(shot,{...shot,target:8}),false)
  assert.equal(equivalent(move,{...move,id:5}),false)
  assert.equal(equivalent(shot,shot),true)
})
test('three different attackers can split across objectives on a public frame',()=>{
  const src=input()(t),old=baseline(t,src).data,undo=installKnownForts(M)
  try{
    const q=locate(M,src.proof.row.config,old.trace.slice(0,t.point.offset),t)
    assert.deepEqual(q,t.team)
    assert.equal(new Set(q.line.map(a=>a.id)).size,3)
    assert.equal(new Set(q.line.map(a=>a.target)).size,3)
    assert.ok(q.expanded>q.line.length)
  }finally{undo()}
})
test('live and retry learning have separate labels and no private model inputs',()=>{
  const p=t.point.proposal,x=features(p,t.team,t.players)
  assert.deepEqual(x,features({...p,result:5,seed:4},{...t.team,seat:99,winner:0},t.players))
  const win={win:true,actions:1215,losses:2,rounds:9},loss={win:false,actions:1250}
  const row={x,available:{solo:true,team:true},results:{base:loss,team:win,solo:loss}}
  const model=learn({},[row]),page=portable(model)
  assert.deepEqual(Object.keys(page),['play/team','play/solo'])
  assert.equal(select(model,p,t.team,t.players),select(page,p,t.team,t.players))
  const ranking=order(model,x,row.available,false)
  assert.equal(ranking.first,'team')
  assert.equal(ranking.miss,'solo')
  assert.ok(!('polish/team' in model))
  assert.equal(better(win,{...win,rounds:8}),true)
  assert.equal(better(win,{...win,losses:5,rounds:8}),false)
  assert.equal(select(page,p,null,3),'base')
})
