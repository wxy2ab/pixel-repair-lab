import {test} from 'node:test'
import assert from 'node:assert/strict'
import {aliases,summarize} from '../scripts/mistvale-evolution-contact-trials.mjs'
import {schedule,compare} from '../scripts/mistvale-evolution-contact-budget.mjs'
import {order} from '../scripts/mistvale-evolution-contact-expand.mjs'
import {selected} from '../scripts/mistvale-evolution-contact-check.mjs'

const move=x=>[{kind:'move',id:3,x,y:1,z:0}]
const result=(hash,win,actions=12)=>({hash,win,actions,rounds:10,losses:2,timeout:false})
const stats={legal:20,roots:6,special:1,nodes:50,cuts:10,skipped:10}
const tree={stats,ranks:[{original:false,value:2,n:4,contact:true},{original:true,value:1}]}
const trees={one:tree,three:tree,five:tree}
const row={id:'t',i:1,seat:0,original:result('a',false),proposal:{trees},results:{
  reset:result('b',false),one:result('c',false),three:result('d',true),five:result('d',true)}}
test('same first order is one rollout and a single recovered seat, keep uncovered seats',()=>{
  assert.deepEqual(aliases({options:{reset:move(1),one:move(2),three:move(3),five:move(3)}}),
    {reset:'reset',one:'one',three:'three',five:'three'})
  const s=summarize([row,{...row,id:'won',original:result('y',true),proposal:null,results:{}}])
  assert.equal(s.offered,1)
  assert.deepEqual(s.recovered,['t'])
  assert.deepEqual(s.deepOnly,['t'])
  assert.equal(s.arms.five.wins,2)
  assert.equal(s.arms.five.vsOne,1)
})
test('preserve original order, charge prefixes and partial continuations',()=>{
  const old={i:1,seat:0,original:row.original,order:['food','formation'],
    logs:[{arm:'food',ended:true,spent:8,hash:'f',win:false},
      {arm:'formation',ended:true,spent:13,hash:'k',win:true}]}
  const {stats,data}=compare([old],[row])
  assert.deepEqual(stats.old.map(t=>t.wins),[0,1,1,1])
  assert.deepEqual(stats.five.map(t=>t.wins),[1,1,1,1])
  assert.deepEqual(stats.fiveAfter.map(t=>t.wins),[0,1,1,1])
  assert.equal(data[0].plans.select[0].spent,12)
  assert.deepEqual(data[0].plans.select[0].log.at(-1),{arm:'contact/five',spent:4,ended:false})
  assert.equal(stats.one[1].lost,1)
})
test('only contact forecasts may decide whether to insert another move',()=>{
  assert.deepEqual(schedule('select',trees,4),[{arm:'five',index:1}])
  assert.deepEqual(schedule('select',null,4),[])
  assert.deepEqual(schedule('select',{five:{ranks:[{original:true}]}},4),[])
  assert.deepEqual(schedule('select',{five:{ranks:[{original:false,n:1,value:100},{original:true,value:0}]}},4),[])
  assert.deepEqual(schedule('select',{five:{ranks:[{original:false,n:3,value:.1},{original:true,value:0}]}},4),[])
})
test('a failed later search never replaces the best previous win',()=>{
  const history=[result('a',false),result('b',true),result('d',false)].map(result=>({result}))
  assert.deepEqual(order(history,3),[1,2,0])
  history.push({result:{...result('c',true),rounds:9}})
  assert.equal(order(history,4)[0],3)
})
test('keep the unmodified controller on a preferred original or missing offer',()=>{
  const a={original:true}
  const b={original:false,action:move(9)[0]}
  const seat=t=>({...row,proposal:{point:{options:{three:move(9)}},trees:{three:{ranks:t}}}})
  const r=selected([seat([a,b]),seat([b,a]),{original:result('q',true)}],'three')
  assert.deepEqual(r,{changed:1,wins:2,gained:1,lost:0})
})
