import test from 'node:test'
import assert from 'node:assert/strict'
import {prefix} from '../scripts/mistvale-evolution-inlet-tide-ground-data.mjs'
import {due,launch} from '../scripts/mistvale-evolution-inlet-tide-ground-view.mjs'
import {decide,features,pairs,fixed,arms} from '../scripts/mistvale-evolution-inlet-tide-ground-policy.mjs'
import {data,readModel,fit,targets,split,summarize} from '../scripts/mistvale-evolution-inlet-tide-ground-fit.mjs'

const eq=assert.deepEqual
test('all seats must share history until the target seat first activates',()=>{
  const traces=Object.fromEntries(['base',...arms].map(a=>[a,[[0,4,{kind:'end'}],[1,4,{kind:a}]]]))
  eq(prefix(traces,1,4).offset,1)
  traces[arms[0]][0][2].kind='move'
  assert.throws(()=>prefix(traces,1,4))
  assert.throws(()=>prefix(traces,1,5))
})
test('only city elimination games with three or four seats may switch, never after a missed window',()=>{
  const config={mode:'city',victory:'eliminate',sides:4}
  eq(due({config}),4)
  eq(due({config:{...config,sides:3,townLimits:{actions:1}}}),5)
  for(const change of [{mode:'war'},{victory:'leaders'},{sides:2}]){
    eq(due({config:{...config,...change}}),null)
  }
  const play=launch({},null,v=>({next:()=>({kind:'end',round:v.round})}),assert.fail,assert.fail)
  for(const round of [1,2,3,5,6])eq(play({round,config}).next(),{kind:'end',round})
})
test('the second board of a stratum and all of its outcomes stay together',()=>{
  const rows=data()
  for(const t of rows){
    const old=split(rows,'forward',t)
    eq(old.length,t.n-1)
    assert.ok(old.every(q=>q.n<t.n))
    const grouped=split(rows,'group',t)
    eq(grouped.length,46)
    assert.ok(grouped.every(q=>q.group!==t.group))
    if(t.rep===2){
      const first=split(rows,'repeat',t)
      eq(first.length,24)
      assert.ok(first.every(q=>q.n<=24))
    }
  }
  assert.throws(()=>fit([rows[0],rows[0]]))
  assert.throws(()=>split(rows,'repeat',rows[0]))
})
test('paired target pools only the adjacent economic and formation alternatives',()=>{
  const outcomes=Object.fromEntries(['base',...arms].map(a=>[a,{win:a===arms[0],timeout:false}]))
  const {label,raw}=targets({outcomes})
  eq(label.slice(0,4),[.6,.2,0,.2])
  eq(raw.slice(0,4),[1,0,0,0])
  eq(raw.slice(4),pairs.map(p=>p.includes(arms[0])?0:-1))
  outcomes.base.timeout=true
  eq(targets({outcomes}).raw.slice(0,4),[1.2,.2,.2,.2])
})
test('release uses only public inputs and keeps the two-arm budget',()=>{
  const rows=data(),model=readModel()
  eq(fit(rows),model)
  assert.doesNotMatch(JSON.stringify(model),/"(?:i|seat|terrain|seed|outcomes|trace|hash|winner|links|commands)":/)
  eq(pairs.length,6)
  eq(new Set(pairs.map(t=>t.slice().sort().join('/'))).size,6)
  eq(decide(fit([]),rows[0].x),{live:'base',pair:fixed})
  for(const row of rows){
    const x={...row.x,get outcomes(){throw Error('label leak')},get commands(){throw Error('future order')}}
    const route=decide(model,x)
    eq(route,decide(model,row.x))
    eq(new Set(route.pair).size,2)
    assert.ok(route.pair.every(k=>arms.includes(k)))
    assert.throws(()=>features({...row.x,round:9},'guarded'),/decision window/)
  }
})
test('a winning pair scores one point even when both alternatives win',()=>{
  const t={i:1,seat:2,outcomes:{base:{win:false,timeout:true},...Object.fromEntries(arms.map(a=>[a,{win:true,timeout:false}]))}}
  const choices=[{i:1,seat:2,routes:{sample:{live:arms[0],pair:fixed}}}]
  const s=summarize([t],choices,'sample')
  eq([s.n,s.wins,s.timeout,s.rescued,s.search,s.anyWin,s.rescuedByPair],[1,1,0,1,1,1,1])
  choices[0].routes.sample.pair=[arms[0],arms[0]]
  assert.throws(()=>summarize([t],choices,'sample'))
})
