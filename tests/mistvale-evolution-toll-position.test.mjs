import {test} from 'node:test'
import assert from 'node:assert/strict'
import {alert,angles,shot,response} from '../scripts/mistvale-evolution-toll-position.mjs'
import {menu,pick} from '../scripts/mistvale-evolution-toll-sort.mjs'
import {improve,order,spend} from '../scripts/mistvale-evolution-toll-learn.mjs'
import {charge} from '../scripts/mistvale-evolution-toll-cost.mjs'
import {diff} from '../scripts/mistvale-evolution-toll-compare.mjs'
const danger={danger:.21,victory:.1}
test('market and victory forecast condition a distant alarm',()=>{
  assert.equal(alert(danger,true,false),true)
  assert.equal(alert(danger,false,false),false)
  assert.equal(alert(danger,false,true),true)
  assert.equal(alert({...danger,victory:.9},true,false),false)
})
test('unknown firing lanes remain possible, no visibility test behind the fog',()=>{
  const s={x:0,y:0}
  const P={distance:(a,b)=>Math.abs(a.x-b.x),sight:()=>assert.fail('unknown tile')}
  const b=angles(P,{}, {tiles:['....'],safe:()=>false},s,[],new Set(['1/0']))
  assert.equal(b.area,.52+.24)
  assert.equal(b.free,0)
  assert.equal(b.unknown,b.area)
})
test('re-read the physical command pool and available inventory',()=>{
  const P={v4Visible:v=>v,townLimits:()=>({actions:0}),commandTypes:{ward:{cost:2}},
    stats:()=>({hp:50}),recipients:()=>[1],usable:s=>!!s.potions}
  const v={phase:'playing',commands:[{points:2}],units:[{type:'leader',id:7,hp:38,acted:true,side:0}],potions:1}
  assert.equal(response(P,v,danger,new Set()).action.order,'ward')
  v.commands[0].used=true
  assert.equal(response(P,v,danger,new Set()).action.item,'potion')
  v.potions=0
  assert.equal(response(P,v,danger,new Set()),undefined)
})
test('stationary follow-up rejects a lethal trade and a hidden victim',()=>{
  const lord={hp:20,id:1},foes=[{u:{id:2}},{u:{id:3}}]
  const P={stats:()=>({reach:1,attacks:[1,2]}),distance:()=>1,sight:()=>true,
    preview:(_,id,v,i)=>{assert.equal(v,2);return {i}},
    exchangeOdds:(_,v,a)=>({kill:.7,loss:a.i?.01:.8,dealt:a.i?10:22,taken:1})}
  const r=shot(P,{s:{},lord,foes},{safe:t=>t.id!==3})
  assert.deepEqual(r.action,{kind:'attack',id:1,target:2,attack:1})
})
test('distinct search windows and reproducible updates from completed trials',()=>{
  const frames=Array.from({length:6},(_,i)=>({p:{round:i+1,town:0,fog:true}}))
  const list=menu(frames,2)
  assert.ok(list.every(a=>a.start<=6&&a.start>0&&a.kind!=='split'))
  assert.equal(list.length,new Set(list.map(t=>t.name)).size)
  const q=pick(list,frames,2,[],[])
  const history=[{...q,win:false,edits:0,actions:450}]
  const next=pick(list,frames,2,history,history)
  assert.notEqual(next.q.name,q.q.name)
  assert.ok(next.q.kind!==q.q.kind||next.q.start!==q.q.start)
  assert.equal(pick([q.q],frames,2,history,history),undefined)
})
test('measure actual divergence even when a proposal was delayed',()=>{
  const a=[0,3,{kind:'end'}],b=[0,4,{kind:'move',x:2}],c=[0,4,{kind:'move',x:3}]
  assert.equal(diff([a,b],structuredClone([a,b]),0),null)
  assert.deepEqual(diff([a,b],[a,c],0),{offset:1,round:4,before:b[2],after:c[2]})
  assert.throws(()=>diff([a,b],[a,c],1))
})
test('winning improvements need a strict gain without compromising the other metric',()=>{
  const b={win:true,losses:4,rounds:12}
  assert.equal(improve(b,b),false)
  assert.equal(improve(b,{...b,rounds:11,losses:5}),false)
  assert.ok(improve(b,{...b,losses:3}))
  assert.ok(improve({...b,win:false},b))
  const s={index:35,menu:[],get outcomes(){throw Error('unpaid label')}}
  assert.deepEqual(order([],s).state,[])
  assert.throws(()=>order([{index:35}],s),/current batch/)
  assert.equal(spend(['a','b'],{base:b,outcomes:{a:{...b,rounds:10,actions:6}}},2).actions,6)
})
test('censored second trial is charged without awarding a victory',()=>{
  const a={id:'1/0',try2:{past:{tried:[{actions:2,good:false},{actions:5,good:true}]}}}
  const b={id:'1/1',try2:{past:{tried:[{actions:4,good:true}]}}}
  assert.deepEqual(charge([a,b],'past',10),{ids:['1/1'],count:2,used:10,partial:4})
  assert.deepEqual(charge([a,b],'past',11).ids,['1/1','1/0'])
})
