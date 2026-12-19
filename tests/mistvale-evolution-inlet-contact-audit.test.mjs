import test from 'node:test'
import assert from 'node:assert/strict'
import {firstDifference,observe,windowOf} from '../scripts/mistvale-evolution-inlet-contact-audit.mjs'

const move={kind:'move',id:11,x:2,y:3},end={kind:'end'}
const shot={kind:'attack',id:11,target:43,attack:0}
const trace=[[1,13,move],[1,13,shot],[1,13,end],[2,13,shot],[0,14,shot],[1,14,shot],[0,15,shot]]

test('a matching ordered shot does not move the point of divergence',()=>{
  const same=structuredClone(trace)
  assert.equal(firstDifference(trace,same,1),null)
  same[2][2]=move
  assert.equal(firstDifference(trace,same,1),2)
  assert.throws(()=>firstDifference(trace,same,2))
  same[2][1]++
  assert.throws(()=>firstDifference(trace,same,1))
  assert.throws(()=>firstDifference(trace,trace.slice(0,1),1))
})

test('a response window crosses the round boundary and ends before our next turn',()=>{
  const event=(offset,id,target,left,back=10)=>({side:trace[offset][0],offset,
    actor:{id,left:back},target:{side:trace[offset][0]===1?2:1,id:target,hp:10,left}})
  const attacks=[event(1,11,43,1),event(3,43,7,0),event(4,25,11,10),
    event(5,11,43,0),event(6,25,11,3)]
  const x=windowOf(trace,attacks,1,1)
  assert.deepEqual([x.firstReply.offset,x.firstTargetReply.offset,x.firstShooterHit.offset],[3,3,6])
  assert.deepEqual([x.until,x.killed,x.lost,x.fellAttacking],[5,[],[7],[]])
  assert.deepEqual(x.incoming.map(t=>t.offset),[3,4])
})

test('a death in our own attack is separate from hostile commands',()=>{
  const attacks=[{offset:1,side:1,actor:{id:11,left:0},target:{side:2,id:43,hp:10,left:3}}]
  const t=windowOf(trace,attacks,1,1)
  assert.deepEqual([t.fellAttacking,t.lost,t.firstReply,t.firstTargetReply],[[11],[],null,null])
  assert.deepEqual(windowOf(trace,attacks,1,2).ours,[])
})

test('visible radius estimates exclude hidden rivals and spent shooters',()=>{
  const chief={id:1,side:0,type:'leader',x:2,hp:44}
  const medic={id:2,side:0,type:'healer',x:3,hp:20,mp:3}
  const used={...medic,id:3,type:'archer',acted:true}
  const foe={id:4,side:2,type:'archer',x:5,hp:18}
  const hidden={...foe,id:5,x:1}
  const v={round:17,fog:'partial',units:[chief,medic,used,foe]}
  const P={v4Visible:s=>s,explored:(s,u)=>u.id!==5,distance:(u,t)=>Math.abs(u.x-t.x),
    stats:u=>({hp:60,mp:3,reach:1,heal:Number(u.type==='healer'),attacks:[]})}
  const x=observe(P,v)
  assert.deepEqual(x,observe(P,{...v,units:[...v.units,hidden]}))
  const r=x.rivals[0]
  assert.deepEqual([r.attackersInRadius,r.alliesInRadius,r.healersInRadius],[[2],[1,2,3],[2]])
})
