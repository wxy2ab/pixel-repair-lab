import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {apply,fitAction,folder,frozenAction} from '../scripts/mistvale-evolution-observe-action-fit.mjs'
import {checkPrefix,bound} from '../scripts/mistvale-evolution-observe-action-eval.mjs'
import {validateBallots} from '../scripts/mistvale-evolution-observe-action-games.mjs'
import {label,score} from '../scripts/mistvale-evolution-observe-wait.mjs'
import {schedule,afterMiss,assess,summarize} from '../scripts/mistvale-evolution-observe-feedback.mjs'

const head=score=>({terms:{bias:[0,1,score]}})
const gate={heads:{duo:head(.12),trio:head(.09),hero:head(.6)},margin:.025}
const context={sides:2,mode:'war',heroes:0,troops:8,contact:'clear'}
const step={offset:7,round:5,context,options:{duo:[],trio:[]},
  features:{orders:[{screen:true},{},{healer:true}],features:{near:5,visible:1}}}
const buy={offset:12,round:6,context,options:{hero:[]},
  features:{hero:{reserve:0,originalCost:{gold:10},screens:1}}}
const model={models:{},table:{}}
const publicOffer=point=>({point,x:{},get results(){throw Error('future outcome')}})

test('Live play accepts in chronological order. A later option or its outcome cannot override a commitment',()=>{
  const first=apply(gate,[publicOffer(step),{get point(){throw Error('future offer')}}])
  assert.equal(first.arm,'duo')
  const cases=[publicOffer(step),publicOffer(buy)]
  assert.deepEqual(apply(gate,cases),first)
  assert.equal(apply({...gate,margin:.12},cases).arm,'hero')
  assert.equal(apply({...gate,margin:.6},cases),null)
  assert.equal(schedule(model,gate,{},cases)[0].arm,'hero')
  assert.throws(()=>assess({model,gate,adjust:{}},[{cases:cases.toReversed(),original:{win:false}}]))
})

test('A failed branch changes the next search choice only. Rotating the same map does not amplify evidence',()=>{
  const rows=Array.from({length:20},(_,i)=>{
    const original={win:false,timeout:false,hash:'base'}
    const result=win=>({win,timeout:false,link:'other'})
    return {id:'trial-'+i,players:2,seat:0,original,cases:[
      {point:step,x:{},results:{original,duo:result(i%2===0),trio:result(i%2!==0)}},
      {point:buy,x:{},results:{original,hero:result(i%2===0)}}]}
  })
  const adjust=afterMiss(rows)
  assert.deepEqual(afterMiss(rows.flatMap(t=>[t,{...t,seat:1}])),adjust)
  assert.ok(adjust['duo/hero']<0&&adjust['trio/hero']>0)
  const cases=[publicOffer(step),publicOffer(buy)]
  assert.deepEqual(schedule(model,gate,{},cases).map(t=>t.arm),['hero','duo','trio'])
  assert.deepEqual(schedule(model,gate,adjust,cases).map(t=>t.arm),['hero','trio','duo'])
  const s=summarize(assess({model,gate,adjust},rows))
  assert.equal(s.wins,10)
  assert.deepEqual(s.budget[1],{k:2,recovered:20,spent:30})
  assert.equal(s.budget[3].spent,30)
})

test('Only a third route winning when both others lost counts as new coverage',()=>{
  const rows=[[1,0,1],[0,1,1],[0,0,1],[0,0,0]].map(([a,b,c])=>({
    results:{base:{win:a},shared:{win:b},action:{win:c}}}))
  assert.deepEqual(bound(rows),{games:4,two:2,three:3,added:1,stillLost:1})
})

test('Refuse changed prefixes, wrong seats, combat streams and silent policy changes',()=>{
  const prefix=[1,4,{kind:'end'}],original={kind:'recruit'},edit={kind:'hire'}
  const base={combat:4,terrain:'terrain',hash:'hash',trace:[prefix,[0,5,original]],result:{win:false}}
  const point={round:5,original,options:{hero:[edit]}}
  const data={...base,hash:'changed',trace:[prefix,[0,5,edit]],ballots:[{arm:'hero',offset:1,point}]}
  checkPrefix(base,data,0)
  checkPrefix(base,{...base,ballots:[]},0)
  assert.throws(()=>checkPrefix(base,data,1))
  assert.throws(()=>checkPrefix(base,{...data,combat:9},0))
  assert.throws(()=>checkPrefix(base,{...data,ballots:[]},0))
  assert.throws(()=>checkPrefix(base,{...data,trace:[[1,3,{kind:'end'}],data.trace[1]]},0))
})

test('The 146-map portable action model refits without reading development results',t=>{
  if(!existsSync(join(folder(2),'summary.json')))return t.skip('Local training archive missing')
  const {summary,model}=fitAction(2,true)
  assert.equal(summary.maps,146)
  assert.equal(summary.seats,182)
  assert.equal(Object.values(summary.metrics).reduce((n,h)=>n+h.rows,0),636)
  assert.deepEqual(frozenAction(2).model,model)
})

test('A rejected opening and an accepted hire can consume the same original recruit command',()=>{
  const original={kind:'recruit'},hire={kind:'hire'}
  const first={offset:0,arm:null,point:{kind:'advance',round:5,original}}
  const second={offset:0,arm:'hero',point:{kind:'purchase',round:5,original,options:{hero:[hire]}}}
  const data={trace:[[0,5,hire]],ballots:[first,second]}
  validateBallots(data,0)
  assert.throws(()=>validateBallots({...data,trace:[[0,5,original]]},0))
  assert.throws(()=>validateBallots({...data,ballots:[second,first]},0))
  assert.throws(()=>validateBallots({...data,ballots:[{...first,point:{...first.point,original:hire}},second]},0))
  validateBallots({trace:[[0,5,original]],ballots:[first,{...second,arm:null}]},0)
})

test('Waiting for a later hire changes only the training label. The live decision cannot see future offers',()=>{
  const original={win:false,timeout:false,hash:'original'},hero={...original,win:true,hash:'hire'}
  const row={id:'example',seat:0,original,cases:[
    {point:{...step,kind:'advance'},x:{},results:{original,duo:original,trio:original}},
    {point:{...buy,kind:'purchase'},x:{},results:{original,hero}}]}
  const {sample,pick}=label(row,gate)
  assert.equal(pick.arm,'hero')
  assert.equal(sample.cases[0].results.original,hero)
  assert.equal(sample.cases[1].results.original,original)
  assert.equal(row.cases[0].results.original,original)
  assert.equal(label(row,{...gate,margin:1}).sample.cases[0].results.original,original)
  const a=score(gate,[row]),b=score(gate,[{...row,cases:row.cases.slice(0,1)}])
  assert.deepEqual(a,b)
  assert.equal(a.wins,0)
  assert.equal(score({...gate,margin:.2},[row]).wins,1)
})
