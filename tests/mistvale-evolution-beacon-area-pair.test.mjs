import {test} from 'node:test'
import assert from 'node:assert/strict'
import {closing,two,modes,menu,covered,evaluate,rank} from '../scripts/mistvale-evolution-beacon-area-pair.mjs'
import {gap} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'

const point=x=>({x,y:0})
const man=(id,x,side,type='line')=>({...point(x),id,side,type,mp:5,hp:25,reach:1,fly:0})
function board(round,units){
  const homes=[man(1,0,0,'leader'),man(2,18,1,'leader'),man(3,28,2,'leader')]
  return {w:29,h:1,tiles:['.'.repeat(29)],players:3,round,gold:10,city:0,wind:0,fog:0,homes,
    units:[...homes,man(5,3,0),...units]}
}
const team=(side,axis)=>({side,axis:point(axis),press:.4,seen:2,probe:.1})
test('历史速度按同一方向、同一单位和真实轮差计算，排除仅本轮可见的单位',()=>{
  const frames=[board(4,[man(6,17,1),man(7,21,2)]),board(6,[man(6,13,1),man(7,16,1),man(8,4,1)])]
  assert.deepEqual(closing(frames,1),{n:1,mean:2})
  assert.deepEqual(closing(frames,2),{n:0,mean:0})
  assert.deepEqual(closing(frames.slice(1),1),{n:0,mean:0})
})
test('中心不同才能占第二名，重复和缺席时按预设顺序回退',()=>{
  assert.deepEqual(two(point(5),point(5),null,point(0),point(8)),[point(5),point(0)])
  assert.throws(()=>two(point(1),point(1)),/distinct/)
  assert.equal(covered([4,20]),true)
  assert.equal(covered([6,4]),true)
  assert.equal(covered([5,5]),false)
  assert.throws(()=>covered([2]))
  assert.throws(()=>covered([6,7,1]))
})
test('公共地形相同则全体方案使用同一个候选池，每个窗口恰好两个中心',()=>{
  const first=board(8,[man(6,16,1),man(7,27,2),man(8,25,2)])
  const frame=board(9,[man(6,15,1),man(7,25,2),man(8,24,2)])
  const x={frames:[first,frame],frame,teams:[team(1,18),team(2,28)]}
  const {policies}=menu(x)
  assert.deepEqual(Object.keys(policies),modes)
  for(const pair of Object.values(policies)){
    assert.equal(pair.length,2)
    assert.ok(gap(...pair)>0)
  }
  assert.deepEqual(menu({...x,win:true,enemyName:'hidden',to:point(14)}).policies,policies)
  const duel=menu({...x,teams:x.teams.slice(0,1)})
  assert.deepEqual(duel.policies.flanks,duel.policies.origin)
})
test('同一预测同时用于两条行动线，缺失目标不伪造命中，主基线坐标须一致',()=>{
  const frame=board(9,[man(6,14,1),man(7,23,2)])
  const vote={i:2,seat:0,players:3,index:1,terrain:'a',
    ...menu({frame,frames:[frame],teams:[team(1,18),team(2,28)]})}
  const to=point(0)
  const observed={...vote,zone:vote.reference,a:{to,home:0,meeting:gap(vote.reference.meeting,to)},b:null}
  const row=evaluate(vote,observed)
  assert.equal(row.b,null)
  assert.equal(covered(row.a.origin),true)
  assert.throws(()=>evaluate(vote,{...observed,seat:2}))
  assert.throws(()=>evaluate(vote,{...observed,zone:{...observed.zone,home:point(1)}}))
})
test('挑选规则先看较弱线的命中数，再比较两线合计，基准保持独立',()=>{
  const distances=names=>Object.fromEntries(modes.map(k=>[k,names.includes(k)?[3,7]:[7,8]]))
  const rows=[{a:distances(['depth','fixed']),b:distances(['depth'])},
    {a:distances(['fixed']),b:distances([])}]
  assert.equal(rank(rows)[0].mode,'depth')
  assert.ok(rank(rows).every(t=>t.mode!=='origin'))
})
