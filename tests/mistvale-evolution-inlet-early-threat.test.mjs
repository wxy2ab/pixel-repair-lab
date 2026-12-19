import assert from 'node:assert/strict'
import test from 'node:test'
import {observeThreat} from '../scripts/mistvale-evolution-inlet-early-threat-policy.mjs'
import {estimate,earlyThreat} from '../scripts/mistvale-evolution-inlet-early-threat-score.mjs'
import {cut,learn,partition,run} from '../scripts/mistvale-evolution-inlet-early-threat-fit.mjs'
import {run as combine,root} from '../scripts/mistvale-evolution-inlet-early-threat-report.mjs'
import {alertFor} from '../scripts/mistvale-evolution-inlet-early-threat-alert.mjs'
import {get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

const lord={id:0,type:'leader',side:0,x:1,hp:40}
const enemy={id:5,side:1,x:8,hp:10}
const guard={id:2,side:0,x:2,hp:10,type:'armor'}
const P={v4Visible:s=>s,stats:u=>({mp:5,reach:2,attacks:[{damage:6,strikes:2,reach:2}],
  hp:40,heal:0,mobility:{}}),distance:(a,b)=>Math.abs(a.x-b.x),evasion:()=>25,
  formation:u=>u.type,canScreen:()=>true,explored:(s,u)=>u.x<9}
const live={round:8,config:{sides:3,victory:'leaders',townLimits:{actions:1},
  get seed(){throw Error('seed read')}},fog:true,units:[lord,enemy,guard],
  get seat(){throw Error('seat read')},get bag(){throw Error('inventory read')}}
test('public threat features ignore concealed opponents and private metadata',()=>{
  const x=observeThreat(P,live),hidden={...enemy,x:9,id:9}
  assert.deepEqual(observeThreat(P,{config:live.config,fog:true,round:8,units:[...live.units,hidden]}),x)
  assert.equal(x.now,1)
  assert.equal(x.front,1)
  const bare=observeThreat(P,{config:live.config,round:8,units:[lord,enemy]})
  assert.ok(x.risk<bare.risk)
})
test('alarm budget never splits ties and missing or duplicate maps fail closed',()=>{
  assert.equal(cut([.1,.2,.3,.4],.5),.3)
  assert.equal(cut([.1,.3,.3,.4],.5),.4)
  assert.ok(cut([.5,.5],.5)>.5)
  const pages=[{index:1,rows:[{terrain:'x',i:1,observations:[]},{terrain:'x',i:2,observations:[]}]}]
  const spec={first:1,last:1,trainEnd:1,calibrateEnd:1}
  assert.throws(()=>partition(pages,spec),/duplicate/)
  assert.throws(()=>partition([],spec))
})
test('rare event head stays finite and ignores future outcome at inference',()=>{
  const x=observeThreat(P,live),model=learn([{start:x,lost:0}],'start','lost')
  assert.ok(Number.isFinite(estimate(model,x)))
  const models={finalRound:14,start:Object.fromEntries(['attacked','lost','damaged'].map(k=>[k,{...model,threshold:.5}]))}
  assert.equal(earlyThreat(P,live,models).lost.alert,false)
  assert.equal(earlyThreat(P,{round:15},models),null)
  assert.throws(()=>estimate(model,{}))
})
test('sealed training labels and frozen head reproduce the held out training comparison',()=>{
  const {splits,results}=run(true)
  assert.deepEqual(splits.map(t=>t.maps),[136,32,48])
  assert.equal(results.start.lost.learned.positives,splits[2].lost)
})
test('duel archive, separate player heads and alarm counts reproduce',()=>{
  const report=combine(true),models=get(root,'model')
  assert.deepEqual(report.stats.duel.splits.map(t=>t.maps),[68,16,24])
  for(const sides of [2,3,4]){
    const v=Object.create(live,{config:{value:{...{victory:'leaders',townLimits:{actions:1}},sides}}})
    const head=(sides===2?models.duel:models.multi).end.lost
    const output=alertFor(P,v,models,'end')
    assert.equal(output.lost.score,estimate(head,observeThreat(P,v)))
    assert.equal(output.lost.alert,output.lost.score>=head.threshold)
  }
  for(const stats of Object.values(report.stats))for(const phase of ['start','end']){
    for(const r of Object.values(stats[phase])){
      assert.equal(r.alerts,r.trueHits+r.falsePositive)
      assert.equal(r.positive,r.trueHits+r.missed)
      assert.equal(r.falsePositive,Object.values(r.falseByRound).reduce((a,b)=>a+b,0))
    }
  }
})
