import assert from 'node:assert/strict'
import test from 'node:test'
import {allocate} from '../scripts/mistvale-evolution-crossfire-hard-policy.mjs'
import {safe} from '../scripts/mistvale-evolution-crossfire-hard-gate.mjs'
import {delta} from '../scripts/mistvale-evolution-crossfire-hard-review.mjs'
const spec={cost:.7}
const aim=(id,target,cell,out=16,loss=0)=>({id,target,cell,out,loss,here:false,kill:0})
const target=(id,hp=31,threat=40)=>({id,hp,threat})
test('只把来自不同射手和不同射位的伤害计入本轮计划',()=>{
  const a=[aim(1,8,'a'),aim(2,8,'a'),aim(1,8,'b')]
  const result=allocate(a,[target(8)],spec)
  assert.equal(result.crew.length,2)
  assert.equal(result.harm,32)
  assert.deepEqual(allocate(a.slice(0,2),[target(8)],spec).crew,[1])
  assert.deepEqual(allocate([a[0],a[2]],[target(8)],spec).crew,[1])
})
test('候选不足时优先保留能攻击其他目标的射手，并扣除反击和危险格损失',()=>{
  const rows=[aim(1,8,'a'),aim(2,8,'b'),aim(1,9,'c')]
  assert.equal(allocate(rows,[target(8),target(9)],spec).first.id,2)
  const candidates=[aim(1,8,'a',17,25),aim(2,8,'b',16,1)]
  assert.equal(allocate(candidates,[target(8,15)],spec).first.id,2)
  assert.equal(allocate([],[],spec),undefined)
})
test('盲区不作为攻击机会，开放射位至少要有两个友军能支援',()=>{
  const own=(id,x,type='archer')=>({id,x,type,side:0,hp:20})
  const s={fog:true,units:[own(1,0,'leader'),own(2,3),own(3,6),{...own(4,8),side:1}]}
  const M={v4Visible:v=>v,distance:(u,t)=>Math.abs(t.x-u.x),explored:()=>true,
    stats:()=>({reach:3}),formation:u=>u.type==='armor'?'armor':'bow'}
  const action={kind:'move',id:2,x:6}
  assert.equal(safe(M,s,action,5),false)
  s.units.push(own(5,5))
  assert.equal(safe(M,s,action,5),true)
  M.explored=()=>false
  assert.equal(safe(M,s,action,5),false)
  s.units[1].type='armor'
  assert.equal(safe(M,s,action,5),true)
})
test('对照最多三个行动周期，短局不补未知结果',()=>{
  const t={rows:[1,2,3,4,5].map(r=>({r,outgoing:2,incoming:1,kills:r,dead:1,dmgIn:11,dmgOut:20}))}
  assert.deepEqual(delta(t,2),{n:3,out:6,incoming:3,kills:9,lost:3,net:6,damage:27})
  assert.equal(delta(t,4).n,2)
})
