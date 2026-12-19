import test from 'node:test'
import assert from 'node:assert/strict'
import {readiness,choose,progress,retryable} from '../scripts/mistvale-evolution-inlet-lance-delay-coach.mjs'
import {extend} from '../scripts/mistvale-evolution-inlet-lance-delay-cross.mjs'
import {create,estimate,learn,reorder,run} from '../scripts/mistvale-evolution-inlet-lance-delay-queue.mjs'
const eq=assert.deepEqual
const b={win:false,rounds:20,actions:30,timeout:false,losses:4}
const y={win:true,rounds:15,actions:60,timeout:false,losses:1}
const ranking=['caravan','guild','foundry','line'].map(arm=>({arm,value:.15}))
const inputs=[0,1].map(seat=>({seat,b,incumbent:'base',ranking}))
test('training and confirmation wait independently for all necessary upstream seals',()=>{
  const s={round5:10,forecast:9,trained:9,prior:9,checked:9}
  eq(readiness(s),{train:null,advance:null,done:false})
  eq(readiness({...s,trained:0,round5:8}).train,null)
  eq(readiness({...s,forecast:10}).train,10)
  eq(readiness({...s,forecast:10,trained:10}).advance,null)
  eq(readiness({...s,forecast:10,trained:10,prior:10}).advance,10)
  eq(choose({delta:0,rescue:2}),'prior')
  eq(choose({delta:5,rescue:-1}),'prior')
  eq(choose({delta:1,rescue:0}),'swap')
  eq(retryable({code:'EMFILE'},1),true)
  eq(retryable({code:'EMFILE'},2),false)
  eq(retryable({code:'ERR_ASSERTION'},0),false)
})
test('frozen regression metrics separate loss severity, timeout and reversal',()=>{
  const t={n:0,keep:0,frozen:0,learner:0,flips:0,lost:0,timeoutDelta:0,lossWorse:0}
  progress(t,b,{...b,losses:9,timeout:true},y)
  progress(t,y,b,b)
  eq(t,{n:2,keep:1,frozen:0,learner:1,flips:0,lost:1,timeoutDelta:1,lossWorse:1})
})
test('only swap the two common-prefix candidates, keeping early town slots fixed',()=>{
  eq(reorder(ranking,{trained:'line'}).map(t=>t.arm),['caravan','line','foundry','guild'])
  eq(ranking.map(t=>t.arm),['caravan','guild','foundry','line'])
  assert.throws(()=>reorder(ranking,{trained:'foundry'}))
  const p={keys:[],mean:[],scale:[],w:{base:[0],guild:[1],line:[0]},margin:0}
  const v={c:{slots:2},incumbent:'foundry',x:{},now:{}}
  eq(extend(p,v,{first:'foundry',alt:'base'}),{first:'foundry',alt:'base',first5:'foundry',alt5:'guild'})
})
test('an incomplete alternative is charged but never yields a winner or a training label',()=>{
  const m=create(),r=run(m,inputs,()=>null)
  eq([r.spent,r.cap,r.hit,r.calls.length,m.panels],[120,120,0,1,0])
  assert.throws(()=>run(m,inputs,()=>({...y,actions:121})),/bill/)
  const prev=estimate(m,2,b,'guild',300)
  learn(m,inputs,[{guild:y},{}])
  const next=estimate(m,2,b,'guild',300)
  assert.ok(next.cost>prev.cost&&next.hit>prev.hit)
  eq(run(m,inputs,()=>y).hit,2)
})
