import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {motion,observer,raw,predict} from '../scripts/mistvale-evolution-vigil-intent-signal.mjs'
import {finish} from '../scripts/mistvale-evolution-vigil-intent-labels.mjs'
import {bin,learn,chooseCut,calibrate,measure,paired} from '../scripts/mistvale-evolution-vigil-intent-learn.mjs'
import {partition,train,evaluate} from '../scripts/mistvale-evolution-vigil-intent-fit.mjs'

test('movement uses the previous lord as a fixed reference and marks a visible disappearance separately',()=>{
  const p=(id,y,hp,side=0)=>({id,x:0,y,hp,side})
  const lord=p(1,2,50),current=p(1,1,42)
  const prior={seat:2,round:5,lord,own:[lord,p(2,3,30)],foes:[p(3,9,25,1),p(4,10,11,2)]}
  const now={seat:2,round:6,lord:current,own:[current],foes:[p(3,7,19,1),p(5,9,30,1)]}
  const x=motion(runtime().distance,now,prior)
  assert.equal(x.ownMotion,1)
  assert.equal(x.mostProgress,2)
  assert.equal(x.ownMissing,1)
  assert.equal(x.newlySeen,1)
  assert.equal(x.noLongerSeen,1)
  assert.equal(x.hostileHurt,6)
  assert.equal(x.hpLoss,8)
  assert.equal(motion(runtime().distance,now,{...prior,seat:3}).prev,0)
  assert.equal(motion(runtime().distance,now,{...prior,round:4}).prev,0)
})

test('the observer cannot see a concealed enemy, private resources or a rejected candidate',()=>{
  const M0=runtime()
  const lord={type:'leader',id:1,side:0,x:1,y:1,hp:45},foe={id:2,side:1,x:4,y:4,hp:30}
  const state={phase:'playing',side:0,seat:1,round:7,fog:true,units:[lord,foe],
    get rng(){throw Error('randomness')},get bag(){throw Error('inventory')},
    get config(){throw Error('configuration')}}
  const tiles=['.....','.....','.....','.....','.....']
  Object.defineProperty(tiles,4,{get(){throw Error('unexplored terrain')}})
  const M={v4Visible:v=>({round:v.round,fog:true,units:v.units.filter(t=>!t.side),gold:[0,0]}),
    explored:(s,p)=>p.y<3,mapOf:()=>({layers:[{w:5,h:5,tiles}],rules:{victory:'leaders'}}),
    distance:M0.distance,stats:u=>({hp:50}),evasion:()=>12}
  const entry={base:0,trees:[['hpLoss',5,-1,1]],calibration:{a:1,b:0},cut:.5}
  const agent=observer(M,{targets:{death:entry}})
  const first=agent.commit(state)
  foe.hp=8
  state.round++
  lord.hp=25
  const preview=agent.preview(state)
  assert.ok(preview.prediction.death.alarm)
  lord.hp=first.x.hp
  const now=agent.commit(state)
  assert.equal(now.x.prev,1)
  assert.equal(now.x.hpLoss,0)
  assert.equal(now.x.visible,0)
  assert.equal(now.prediction.death.alarm,false)
})

test('a single actor can trigger focus twice without death or three casualties',()=>{
  const row={hits:2,losses:3,parties:new Set([1]),sources:new Set([77])}
  const info={losses:[5],lordHP:[1],reason:'playing'}
  const result=finish(row,info,0)
  assert.deepEqual(result.y,{focus:1,death:0,attrition:0})
  assert.equal(result.detail.shooters,1)
  assert.equal(result.detail.parties,1)
  assert.deepEqual(finish({...row,hits:1},{...info,losses:[6],lordHP:[0]},0).y,
    {focus:0,death:1,attrition:1})
})

test('all seats on a terrain belong to one cohort and fitting refuses held-out samples',()=>{
  const game={id:'a',index:1,terrain:'same',split:'fit',rows:[]}
  assert.throws(()=>partition([game,{...game,id:'b',split:'holdout',index:3}]),/Map crosses/)
  const item={split:'holdout'}
  assert.throws(()=>train([item],[]))
  assert.throws(()=>train([],[item]))
  assert.throws(()=>evaluate([{split:'fit'}],{}))
})

test('threshold selection and average precision treat score ties as a group',()=>{
  const sample=[{p:.6,y:0},{p:.6,y:1},{p:.9,y:1},{p:.1,y:0}]
  const cut=chooseCut(sample),m=measure(sample,cut)
  assert.equal(cut,.6)
  assert.equal(m.tp,2)
  assert.equal(m.fp,1)
  assert.equal(m.recall,1)
  assert.equal(m.fpr,.5)
  assert.equal(m.auc,.875)
  assert.equal(m.ap,(1+2/3)/2)
  assert.deepEqual(measure(sample.toReversed(),cut).bins,m.bins)
  const constant=calibrate(sample.map(t=>({z:0,y:t.y})))
  assert.equal(constant.a,0)
  assert.ok(Number.isFinite(constant.b))
})

test('clustered comparison preserves pairing, gives identical predictions zero delta and rejects mixed rows',()=>{
  const samples=[{id:'1',terrain:'a',p:.5,y:0},{id:'2',terrain:'a',p:.5,y:1},{id:'3',terrain:'b',p:.6,y:0}]
  assert.deepEqual(paired(samples,samples),{maps:2,difference:0,p025:0,p975:0})
  assert.throws(()=>paired(samples,samples.toReversed()))
})

test('movement-only data separate the ablated fit and portable predictor, with deterministic calibration',()=>{
  const make=(n,split)=>Array.from({length:n},(_,i)=>{
    const high=+(i%4===0)
    return {split,terrain:String(i%5),id:String(i),x:{fixed:1,incoming:high,steps:1,front:1,massRisk:2,
      oneMove:1,peak:.2,combined:.1,exposed:1},y:{focus:high,death:high,attrition:high}}
  })
  const sample=make(160,'fit')
  const layout=bin(sample,false)
  assert.ok(!layout.some(t=>t.key==='incoming'))
  const ablated=learn(sample,'death',layout)
  assert.equal(raw(ablated,sample[0].x),raw(ablated,sample[1].x))
  const bundle=train(sample,make(80,'calibrate'))
  const model=JSON.parse(JSON.stringify({targets:{death:bundle.death.history}}))
  assert.ok(predict(model,sample[0].x).death.p>predict(model,sample[1].x).death.p)
  const results=evaluate(make(40,'holdout'),bundle)
  assert.equal(results.reports.death.scores.history.auc,1)
  assert.equal(results.reports.death.scores.static.auc,.5)
})
