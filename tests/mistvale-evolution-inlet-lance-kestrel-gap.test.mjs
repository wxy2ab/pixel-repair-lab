import test from 'node:test'
import assert from 'node:assert/strict'
import {gate,classify,summary,diagnose,readSearch} from '../scripts/mistvale-evolution-inlet-lance-kestrel-gap.mjs'
const eq=assert.deepEqual
const v={c:{n:3,slots:1,goal:'leaders',first:1,fog:'all'},incumbent:'base',x:{},now:{enemy_n:0}}
const item=(wins,b='base',pair=b,pool=b,agree=pair===pool?pool:b)=>{
  const y=Object.fromEntries(['base','guild','line','caravan','foundry'].map(a=>[a,{win:wins.includes(a),hash:a}]))
  return classify({...v,incumbent:b},y,{keep:b,paid_pair:pair,paid_pool:pool,paid_agree:agree},b)
}
test('production closes the R5 menu without inspecting its counterfactual public window',()=>{
  eq(gate(v),'open')
  for(const incumbent of ['caravan','foundry'])
    eq(gate({...v,incumbent,get now(){assert.fail('read a future view')}}),'production')
  eq(gate({...v,x:null}),'noOpening')
  eq(gate({...v,now:null}),'noWindow')
  eq(gate({...v,c:{...v.c,slots:0}}),'unlimited')
})
test('a seat winnable in both families counts once, incumbent wins never count as rescues',()=>{
  const rows=[item(['line','guild','foundry']),item(['line'],'caravan'),item(['foundry']),
    item(['base','line','guild','caravan','foundry']),item([])]
  const r=summary(rows)
  eq([r.n,r.original,r.potential,r.sharedOnly,r.productionOnly,r.both,r.r5,r.outsideR5],
    [5,1,3,1,1,1,1,2])
})
test('rejected proposals, wrong switches and newly lost wins are disjoint',()=>{
  const rows=[item(['line']),item(['line'],'base','line'),item(['line'],'base','guild','guild'),
    item(['base'],'base','line','line'),item(['guild'],'base','guild','guild')]
  const r=summary(rows)
  eq(r.missed,{bothKeep:1,disagree:1,wrongSwitch:1})
  eq(r.agree,{changes:3,flips:1,lost:1,net:0})
  eq(r.r5,4)
})
test('never credit an unexecutable choice or a fabricated agreement',()=>{
  assert.throws(()=>item(['guild'],'foundry','guild','guild'))
  assert.throws(()=>item(['guild'],'base','line','guild','guild'))
  assert.throws(()=>item(['foundry'],'base','foundry','foundry'))
})
test('sealed SEARCH pages agree with prior counts and account for both groups separately',()=>{
  const rows=readSearch()
  const a=diagnose(rows.history),b=diagnose(rows.later)
  for(const [d,n,w,possible,shared,early,either,g,r5,miss,save,loss] of [
    [a,840,224,240,135,55,50,478,87,153,12,6],
    [b,56,17,11,4,2,5,33,7,4,1,0]
  ]){
    const q=d.overall
    eq([q.n,q.original,q.potential,q.sharedOnly,q.productionOnly,q.both,q.eligible,
      q.r5,q.outsideR5,q.agree.flips,q.agree.lost],[n,w,possible,shared,early,either,g,r5,miss,save,loss])
    eq([d.missingCommonWindow,d.noEnemyButNotFullFog,d.enemyInFullFog,d.identicalR5Traces],[0,0,0,0])
    eq(Object.keys(d.gate).sort(),['open','production'])
  }
  eq(a.gate.production.potential,109)
  eq(a.overall.missed,{bothKeep:16,disagree:54,wrongSwitch:5})
  eq(a.pairOnly.pair,{changes:240,flips:40,lost:49,net:-9})
  eq(a.pairOnly.harbor,{changes:23,flips:7,lost:2,net:5})
})
