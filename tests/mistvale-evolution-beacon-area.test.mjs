import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gap} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'
import {design,predict,choose} from '../scripts/mistvale-evolution-beacon-area-policy.mjs'
import {permission} from '../scripts/mistvale-evolution-beacon-area-source.mjs'
import {attach,stats,analyze,interval,rank,folds,disjoint,rules,vote} from '../scripts/mistvale-evolution-beacon-area.mjs'
import {paired,split} from '../scripts/mistvale-evolution-beacon-area-error.mjs'

const pos=x=>({x,y:0})
function scene(spread=3){
  const unit=(x,side,type)=>({...pos(x),type,side,mp:5,reach:1,hp:25,fly:0})
  return {frame:{w:21,h:1,tiles:['.'.repeat(21)],round:5,players:2,city:0,fog:1,gold:100,wind:0,
    units:[unit(0,0,'leader'),unit(2,0,'bow'),unit(20,1,'leader'),unit(20-spread,1,'line')],
    homes:[{...pos(0),side:0},{...pos(20),side:1}]},
    teams:[{side:1,press:.4,probe:.1}]}
}
test('主威胁作战单位平均离营达到门槛时保护领主，敌军首领本身不稀释距离',()=>{
  assert.deepEqual(predict(scene(3),rules.spread3),{k:'protect',center:pos(2)})
  assert.deepEqual(predict(scene(2),rules.spread3),{k:'line',center:pos(14)})
  const x=scene(2)
  x.frame.units.push({...x.frame.units.at(-1),x:16})
  assert.equal(design(x).signals.them_spread,3)
  assert.equal(predict(x,rules.spread3).k,'protect')
  assert.throws(()=>choose({},rules.spread3))
})
test('保护区沿地图选点，遇断路时不杜撰可达路径',()=>{
  const x=scene()
  x.frame.tiles=['..m'+'.'.repeat(18)]
  assert.deepEqual(predict(x,rules.spread3).center,pos(0))
  x.frame.tiles=['..?' + '.'.repeat(18)]
  assert.ok(gap(predict(x,rules.spread3).center,pos(0))<=2)
  assert.throws(()=>predict(x,'private'))
  x.frame.homes.pop()
  assert.throws(()=>design(x),/Missing public/)
})
test('投票只接受公开快照，改变编号、地形哈希或赛后标签不改变预测',()=>{
  const x=scene()
  const build=patch=>vote({index:12,rows:[{i:4,seat:0,terrain:'t',x,...patch}]},rules.spread3)[0]
  const a=build({}),b=build({i:99,terrain:'other',winner:1,
    x:{...x,seed:12,opponent:'unknown',a:{to:pos(20)},b:{to:pos(0)}}})
  assert.deepEqual(a.center,b.center)
  assert.equal(a.target,1)
  assert.ok(!('winner' in b))
  assert.equal(Object.keys(a.center).length,2)
})
test('留出只允许已封存训练方案，跨批重复地形被拒绝',()=>{
  for(const i of [12,8,9])permission(i)
  for(const i of [10,11,13,15])assert.throws(()=>permission(i),/sealed predictor/)
  assert.equal(disjoint([['a','b'],['c']]),3)
  assert.throws(()=>disjoint([['a'],['a']]),/Overlapping/)
})
test('两臂先取较小命中数，再按总命中数决胜，留一使用整批',()=>{
  const make=(index,terrain,fields)=>({index,terrain,
    table:Object.fromEntries(Object.keys(rules).map(k=>[k,fields[k]??[0,0]]))})
  const a=make(12,'map-1',{line:[1,1],push:[1,0]})
  const b=make(8,'map-2',{push:[1,0],cross:[1,1]})
  const c=make(9,'map-3',{push:[1,0],cross:[1,1]})
  assert.equal(rank([a,b,c])[0].name,'cross')
  assert.equal(folds([a,b,c])[0].name,'cross')
  assert.throws(()=>folds([a,{...b,terrain:a.terrain},c]),/Overlapping/)
})
const forecast={index:1,i:1,seat:1,round:3,terrain:'a',players:2,target:0,center:pos(2),line:pos(14)}
function actual(x,z=0){
  const to={...pos(x),z}
  return {step:4,expected:true,actor:0,to,home:z?null:x,fixed:z?null:Math.abs(x-5),meeting:z?null:Math.abs(x-10)}
}
const truth={...forecast,actor:0,zone:{home:pos(0),fixed:pos(5),meeting:pos(10)},a:actual(6),b:actual(8)}
test('半径四含边界，两臂共用主选中心，不能事后改用更近的候选',()=>{
  const rows=attach([forecast],[truth]),s=analyze(rows)
  assert.equal(rows[0].a.area,4)
  assert.equal(rows[0].b.area,6)
  assert.equal(s.all.a.coverage.area.within4,1)
  assert.equal(s.all.b.coverage.area.within4,0)
  assert.equal(s.all.b.paired.meeting.loss,1)
  assert.equal(s.stable.area,0)
  assert.equal(s.stable.meeting,1)
  assert.throws(()=>attach([forecast],[{...truth,seat:0}]))
  assert.throws(()=>attach([forecast],[{...truth,a:{...truth.a,step:5}}]))
  assert.throws(()=>attach([forecast],[{...truth,a:{...truth.a,home:2}}]))
})
test('无来袭与非地面来袭分别记账，区间重采样不拆分同图席位',()=>{
  const inactive=attach([forecast],[{...truth,a:null,b:actual(4,1)}])
  assert.equal(stats(inactive,'a').incoming,0)
  assert.equal(stats(inactive,'b').incoming,1)
  assert.equal(stats(inactive,'b').coverage.area.n,0)
  const pair=terrain=>[{terrain,net:-1},{terrain,net:1}]
  assert.equal(interval(pair('x')),null)
  assert.deepEqual(interval([...pair('x'),...pair('y')]),[0,0])
})
test('两个受击格相距超过两个半径才必然不能同时覆盖',()=>{
  const near={a:{to:pos(0),area:4},b:{to:pos(8),area:4}}
  const far={a:{to:pos(0),area:5},b:{to:pos(9),area:4}}
  assert.deepEqual(paired([near,far,{a:null,b:far.b}]),
    {n:2,sameCell:0,incompatible:1,both:1,one:1,neither:0})
})
test('选对进攻方和选对接战区域是两个指标',()=>{
  const out=split([{expected:false,home:2,area:3,fixed:10,meeting:8},
    {expected:true,home:6,area:5,fixed:4,meeting:1}])
  assert.equal(out.right.area,0)
  assert.equal(out.right.meeting,1)
  assert.equal(out.wrong.area,1)
  assert.equal(out.all.area,1)
})
