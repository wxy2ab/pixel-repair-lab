import assert from 'node:assert/strict'
import test from 'node:test'
import {alternatives} from '../scripts/mistvale-evolution-inlet-watchtower-choice.mjs'
import {available} from '../scripts/mistvale-evolution-inlet-watchtower-active.mjs'
import {live} from '../scripts/mistvale-evolution-inlet-selfplay-policy.mjs'
import {fit,label,select,summarize,diagnosis} from '../scripts/mistvale-evolution-inlet-selfplay-learn.mjs'
import {append,train,update} from '../scripts/mistvale-evolution-inlet-selfplay-loop.mjs'

const eq=assert.deepEqual
const c={mode:'war',sides:2,victory:'leaders',fog:'partial'}
function event(round=4){
  const option=(target,kill)=>({target,lord:0,ownLord:0,hero:0,pressure:0,threat:10,
    hp:24,kill,loss:0,dealt:8+10*kill,taken:4,first:0,healer:0,ranged:0,
    revive:0,enemyRevive:0,trade:12*kill,protect:18*kill})
  return {round,hp:30,index:0,options:[option(1,0),option(2,.8),option(3,.6)],picks:{trade:1,protect:2}}
}
const a=event(),win={win:true,rounds:30,losses:17,actions:100},loss={...win,win:false}
const trial=(y,route='probe')=>({ordinal:0,k:'trade',y,route})
const repeat=(t,n)=>Array.from({length:n},()=>t)
test('blind action generation and live play cannot use the outcome of the reference',()=>{
  const empty=fit([],0)
  eq(live(empty,c,a),null)
  const yes=select(empty,c,[a],true,1,0),no=select(empty,c,[a],false,1,0)
  eq(yes[0],no[0])
  eq(yes[0].route,'probe')
  eq(select(empty,c,[],true,5,0),[])
  eq(alternatives({...a,picks:{trade:1,protect:1}}),['trade'])
})
test('search labels intentionally conditioned on defeat never enter the live model',()=>{
  const biased=label(c,a,trial(win,'rescue'),loss,2)
  const m=fit(repeat(biased,20),0)
  eq([m.publicCount,m.count,m.live,m.refine],[0,20,null,null])
  assert.ok(m.rescue.some(x=>x!==0))
  eq(live(m,c,a),null)
})
test('a real winner change is signed, while refinement requires both quality constraints',()=>{
  const good=label(c,a,trial(win),loss,1),bad=label(c,a,trial(loss),win,1)
  eq([good.preference,good.delta,good.better],[1,1,1])
  eq([bad.preference,bad.delta,bad.better],[-1,-1,0])
  eq(label(c,a,trial({...win,rounds:28,losses:18}),win,1).better,0)
  eq(label(c,a,trial({...win,rounds:28}),win,1).better,1)
  eq(live(fit(repeat(good,30),0),c,a),'trade')
  eq(live(fit(repeat(bad,30),0),c,a),null)
})
test('multiple alternatives on one seat give one rescue, original wins survive rejection',()=>{
  const rows=[{b:loss,trials:[trial(win),trial(win,'rescue')],events:[a]},
    {b:win,trials:[trial(loss,'live')],events:[a]}]
  const r=summarize(rows)
  eq([r.seats,r.branches,r.saved,r.rejected,r.loss,r.base,r.live],[2,3,1,1,1,1,0])
})
test('three dry maps widen the search and a new success restores normal breadth',()=>{
  let s=null
  for(let i=0;i<3;i++)s=diagnosis({better:0,loss:0,gain:0},s)
  eq(s.next,'expand')
  const choices=select(train([],s),c,[a,event(12)],false,0,0)
  eq(choices.map(t=>t.ordinal),[0,1])
  eq(diagnosis({better:1,loss:0,gain:1},s).dry,0)
  eq(train([],{dry:1,bad:2}).margin,.15)
})
test('a retrained model applies to the next map and samples remain bounded',()=>{
  const history=[],before=train(history)
  const sample=label(c,a,trial(win),loss,1)
  const after=update(null,history,[{b:loss,events:[a],trials:[trial(win)]}],[sample])
  eq([before.count,before.live,after.model.count],[0,null,1])
  eq(train(history,after.diag),after.model)
  append(history,repeat(sample,4100))
  eq(history.length,4096)
})
test('the engine, not the model, controls a surviving force after the leader dies',()=>{
  const data={trace:[[1,2,{kind:'attack'}],[1,2,{kind:'attack'}]]}
  const t={seat:1,first:{round:2,offset:1,prior:data.trace[1][2]}}
  const g={side:1,s:{round:2,units:[{type:'leader',side:0}]},act(){this.s.units=[{side:0,type:'sword'}];return true}}
  eq(available(g,data,t),false)
})
test('a corrupt or non-finite training feature is rejected',()=>{
  const sample=label(c,a,trial(win),loss,1)
  sample.v[5]=NaN
  assert.throws(()=>fit([sample],0))
})
