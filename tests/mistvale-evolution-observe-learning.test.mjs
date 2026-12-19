import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {learn,predict} from '../scripts/mistvale-evolution-observe-learn.mjs'
import {decide} from '../scripts/mistvale-evolution-observe-policy.mjs'
import {selector} from '../scripts/mistvale-evolution-routing-policy.mjs'
import {disjoint} from '../scripts/mistvale-evolution-observe-data.mjs'
import {fitRows,frozen,folder} from '../scripts/mistvale-evolution-observe-fit.mjs'
import {scoreRow} from '../scripts/mistvale-evolution-observe-eval.mjs'
import {order,fitOrder,compare,failures} from '../scripts/mistvale-evolution-observe-order.mjs'
import {setbacks,urgency} from '../scripts/mistvale-evolution-observe-window.mjs'

const examples=Array.from({length:20},(_,j)=>({id:'a'+j,seat:0,
  x:{bias:1,'space/passLead':j%2,'budget/static':5},target:j%2?1:-1}))

test('All rotations of one terrain have unit mass and share the same validation fold',()=>{
  const once=learn(examples)
  const rotated=learn(examples.flatMap((t,i)=>i%2?[t,{...t,seat:1}]:[t]))
  assert.equal(once.metrics.maps,20)
  assert.equal(rotated.metrics.maps,20)
  assert.ok(Math.abs(once.metrics.best.mse-rotated.metrics.best.mse)<1e-9)
  for(const t of examples){
    const score=predict(once.gate,t.x)
    assert.ok(t.target*score>0)
    assert.ok(Math.abs(score-predict(rotated.gate,t.x))<1e-9)
  }
  assert.ok(!Object.hasOwn(once.gate.terms,'budget/static'))
  assert.equal(predict(learn(examples,{originalOnly:true}).gate,examples[0].x),0)
  assert.throws(()=>learn(examples.concat(examples[0])),/Repeated task/)
  assert.throws(()=>learn(examples.concat({id:'extra',seat:0,x:{bias:1},target:1})),/Incomplete numeric/)
})

test('Reject training on dev results, same terrain with a new name or duplicate seats',()=>{
  const row={group:'dev-3',id:'dev-3-108',terrain:'a'.repeat(64),players:3,seat:0}
  assert.throws(()=>fitRows([row]),/partition/)
  assert.throws(()=>disjoint([row],[row]),/Duplicate/)
  assert.throws(()=>disjoint([row],[{...row,id:'other'}]),/Terrain/)
  assert.throws(()=>disjoint([row],[{...row,terrain:'b'.repeat(64),seat:1}]),/Changed terrain/)
  assert.equal(disjoint([row],[{...row,seat:1}]),1)
})

test('Use the live board at the first disagreement only. No further observation after committing',()=>{
  const plans=[{x:{sides:2,troops:5,foes:3,fog:0,city:0,limited:0}},{name:'alternative',x:{}}]
  const gate={version:2,margin:0,terms:{'budget/gem':[3.5,1,1]}}
  for(const gem of [3,4]){
    let board={gem:10},calls=0,primary=0,receipt
    const select=decide({}, {gate},()=>primary,()=>{calls++;return board},()=>({}),
      (_,v)=>({gem:v.gem}),selector,t=>{receipt=t})
    assert.equal(select('edit-bond',plans,0),0)
    assert.equal(calls,0)
    board={gem}
    primary=1
    assert.equal(select('edit-bond',plans,0),+(gem===4))
    assert.equal(receipt.score,predict(gate,receipt.x))
    board={gem:7-gem}
    assert.equal(select('edit-bond',plans,0),+(gem===4))
    assert.equal(calls,1)
  }
})

test('Terminal results cannot change a routing score or its choice',()=>{
  const shared={win:true},base={win:false},gate={version:2,margin:0,terms:{bias:[0,1,.4]}}
  const row={shared,base,x:{bias:1},menu:{kind:'edit-axis'}}
  const a=scoreRow(row,{gate}),b=scoreRow({...row,shared:base,base:shared},{gate})
  assert.deepEqual(a.ratings,b.ratings)
  assert.notEqual(a.results.gate.win,b.results.gate.win)
  assert.throws(()=>scoreRow({...row,menu:null,x:null},{gate}))
})

function seat(i){
  const original={win:false,timeout:false}
  const point={offset:2,options:{duo:[],trio:[]},
    context:{sides:2,mode:'war',contact:'clear',heroes:1,troops:8},
    features:{orders:[{screen:true},{},{healer:true}],features:{near:4,visible:0}}}
  const results={original,duo:{win:i%2===1,timeout:false},trio:{win:i%2===0,timeout:false}}
  return {id:'trial-'+i,seat:0,players:2,original,cases:[{point,results,x:{'space/passLead':i%2}}]}
}

test('Search uses differential returns. Ranking needs no treatment results',()=>{
  const train=Array.from({length:20},(_,i)=>seat(i)),{model}=fitOrder(train)
  for(const i of [20,21]){
    const {cases}=seat(i)
    const input=cases.map(({point,x})=>({point,x,get results(){throw Error('Future outcome')}}))
    const [first]=order(model,false,input)
    assert.equal(first.arm,i%2?'duo':'trio')
  }
  const out=failures(compare(model,[seat(20),seat(21)]))
  assert.equal(out.possible,2)
  assert.equal(out.byBudget[0].uniform,1)
  assert.equal(out.byBudget[0].observed,2)
  assert.equal(out.byBudget[1].spentObserved,2)
  assert.equal(out.byBudget[1].old,2)
  assert.equal(out.byBudget[1].spentOld,3)
})

test('A forecast window can plan purchases before a setback and support at contact',()=>{
  const a={round:6,ids:[2,3,4,5],hp:40,pressure:0}
  const turns=[a,{...a,round:7},{...a,round:8},{...a,round:9,hp:20,ids:[2,3]}]
  const hits=setbacks(turns,false)
  assert.equal(hits[2].lost,2)
  assert.equal(hits[2].injury,.5)
  assert.equal(hits[3].cost,0)
  assert.equal(urgency(hits,6,2),urgency(hits,8,0))
  assert.ok(urgency(hits,6,2)>urgency(hits,6,0))
  assert.equal(urgency(hits,9,0),0)
  assert.equal(setbacks(turns,true)[3].lost,2)
})

test('Frozen training snapshots refit exactly and all missing votes remain in the cohort',t=>{
  if(!existsSync(join(folder(1),'summary.json')))return t.skip('Local training archive missing')
  const {training,summary,model,original}=frozen(1)
  const f=fitRows(training)
  assert.equal(summary.maps,200)
  assert.equal(training.length,344)
  assert.equal(summary.metrics.rows,234)
  assert.deepEqual(model.gate,f.gate)
  assert.deepEqual(original,f.simple.gate)
  assert.ok(Object.keys(f.gate.terms).some(k=>k.startsWith('budget/')))
  assert.ok(Object.keys(f.gate.terms).some(k=>k.startsWith('space/')))
})
