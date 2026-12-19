import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule,coverage,learn,rate,compare,merge} from '../scripts/mistvale-evolution-compass-options.mjs'
const end=(win,actions=800)=>({win,actions})
function sample(i,early=false,deploy=true,won=false){
  const p={seat:0,i,terrain:'board'+i,players:3}
  const base=end(won)
  return merge({...p,link:'key',results:{staged:base}},
    {...p,prior:'key',results:{staged:base,safer:end(early)},decision:true},
    {...p,results:{keep:base,march:base,group:base},decision:null},
    {...p,before:base,after:end(deploy)},
    [{round:4,teams:[{side:1,seen:1,press:.3}],commands:[{side:1,stage:'deploy'}]}])
}
test('同席只能救回一次，独有胜局排除其它能赢的方案',()=>{
  const rows=[sample(1),sample(2,true),sample(3,false,false,true)]
  assert.deepEqual(coverage(rows),{n:3,base:1,rescued:2,withAll:3,
    unique:{safer:0,march:0,group:0,muster:1}})
  const model=learn(rows)
  assert.equal(model.muster.n,2)
  assert.ok(rate(model,'muster',3)>rate(model,'safer',3))
  assert.equal(compare(rows,model).find(t=>t.mode==='previous').wins,1)
  assert.equal(compare(rows,model).find(t=>t.mode==='all').wins,2)
})
test('仅在原局真实产生部署机会时允许备选，不能靠其终局选择',()=>{
  const a=sample(1,false,true)
  const b=sample(1,true,false)
  assert.deepEqual(a.start,b.start)
  assert.throws(()=>merge({link:'correct'},{prior:'other'},{},{},[]))
  const result=schedule([b.start],{},'short',50,({arm})=>({actions:50,win:arm==='safer',finished:true}))
  assert.equal(result.wins,1)
  assert.equal(result.log.length,1)
  assert.throws(()=>schedule([a.start],{},'short',10,()=>({actions:10,win:true,finished:false})))
})
