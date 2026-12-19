import test from 'node:test'
import assert from 'node:assert/strict'
import {warning,refill} from '../scripts/mistvale-evolution-relief-watch.mjs'
import {windowFor} from '../scripts/mistvale-evolution-relief-sortie.mjs'
import {queue,tally} from '../scripts/mistvale-evolution-relief-revisit.mjs'
import {schedule,measure} from '../scripts/mistvale-evolution-relief-fleet.mjs'
import {musterPlan} from '../scripts/mistvale-evolution-relief-muster.mjs'
import {transaction} from '../scripts/mistvale-evolution-relief-budget.mjs'
import {preference} from '../scripts/mistvale-evolution-relief-bearing.mjs'
import {order,learn} from '../scripts/mistvale-evolution-relief-adjust.mjs'

const d=(a,b)=>Math.abs(a.x-b.x),lord={type:'leader',x:0,side:0},axis={x:14}
const soldier=(id,x,side=0)=>({id,type:'archer',side,x,reach:3,mp:6,remaining:6,maxHp:30,hp:30})
const frame={round:5,wind:1,homes:[lord,{side:1,x:19},{side:2,x:20}],
  units:[lord,soldier(1,13),soldier(2,1),soldier(3,2),soldier(4,1)]}
const plan={side:1,press:.25,axis}
test('two visible units in a broad reach band can raise a reserve without knowledge of their bag',()=>{
  const scout={units:[lord,soldier(5,19,1)]}
  assert.deepEqual(warning(d,scout,[plan]),[])
  const seen={units:[...scout.units,soldier(6,21,1)]}
  const first=warning(d,seen,[plan])
  assert.equal(first[0].close,2)
  const quiet=[{...plan,press:0}]
  const fading=warning(d,scout,quiet,first)
  assert.equal(fading[0].age,1)
  assert.deepEqual(warning(d,scout,quiet,fading),[])
  assert.deepEqual(warning(d,{...seen,enemyWind:9},[plan]),first)
})
test('refill requires a usable item and three units which actually spent movement',()=>{
  const s={units:frame.units.slice(1).map(t=>({...t,mp:2})),bag:{tailwind:1}}
  const M={stats:()=>({mp:6}),v4Visible:v=>v,usable:()=>true}
  assert.equal(refill(M,s).item,'tailwind')
  s.units[0].acted=true
  s.units[1].mp=5
  assert.equal(refill(M,s),undefined)
})
test('a lone scout cannot trigger an early group burst, local contact can',()=>{
  const far={x:27}
  assert.equal(musterPlan(d,frame,[],far,false).launch,false)
  assert.equal(musterPlan(d,frame,[],far,true).launch,true)
  assert.equal(musterPlan(d,frame,[{press:.4,close:3}],far,false).launch,true)
  assert.equal(musterPlan(d,{...frame,wind:0},[{press:.4,close:3}],far,false).launch,false)
  assert.equal(musterPlan(d,frame,[],frame.homes[1],false).launch,true)
  const hurry=windowFor(d,frame,[{side:2,press:.7}])
  assert.equal(hurry.side,2)
  assert.equal(hurry.stock,1)
  assert.equal(windowFor(d,frame,[]).side,1)
})
test('directional pressure must justify the extra travel and switching cost',()=>{
  const teams=[{side:1,press:.11,probe:0,elsewhere:0},{side:2,press:.6,probe:.1,elsewhere:0}]
  assert.equal(preference(d,frame,teams,1,1).best.side,2)
  assert.equal(preference(d,frame,teams,2,1),null)
  const far={...frame,homes:[lord,frame.homes[1],{side:2,x:45}]}
  assert.equal(preference(d,far,teams,1,1),null)
  assert.equal(preference(d,frame,teams.slice(0,1),1,1),null)
})
test('stop a buy/sell reversal, allow split payments and a new purchase after crafting',()=>{
  const trade=transaction(),a={kind:'economy',op:'buy',type:'wood'}
  assert.ok(trade(a)&&trade(a))
  assert.ok(trade({...a,op:'sell',type:'stone'}))
  assert.equal(trade({...a,op:'sell'}),false)
  assert.ok(trade({kind:'economy',op:'craft',type:'tailwind'}))
  assert.ok(trade({...a,op:'sell'}))
})
test('third pass includes only unsolved leaders with both failed earlier attempts',()=>{
  const row={i:9,seat:1,players:2,score:{win:false}}
  const trials=[1,2].map(pass=>({id:'9/1',pass,group:'2/leaders',score:{win:false}}))
  assert.deepEqual(queue([row],trials),[row])
  assert.deepEqual(queue([row],trials.slice(1)),[])
  assert.deepEqual(queue([{...row,score:{win:true}}],trials),[])
  trials[1].score.win=true
  assert.deepEqual(queue([row],trials),[])
})
test('separate grid experiments, training pilots and paired comparisons',()=>{
  const jobs=Array.from({length:88},(_,i)=>({i,seat:1}))
  assert.equal(schedule(jobs).length,194)
  const a={id:'3/1',method:'muster',score:{hash:'A',win:true,actions:8}}
  const b={id:'3/1',method:'quiet',score:{hash:'B',win:false,actions:5}}
  const p={...a,method:'6-13',pilot:true,id:'0/1'}
  assert.deepEqual(measure([p,a,b]).scores,{n:1,changed:1,muster:1,quiet:0,gain:1,loss:0})
  assert.equal(measure([p,a]).scores.n,0)
  const r=tally([p,{...a,method:'timed'},{...b,method:'blind'}])
  assert.equal(r.otherWins,1)
  assert.equal(r.outcomes.gain,1)
})
test('learn only after the rotation, reject missing arms or mixed boards',()=>{
  const init={}
  const choices={budget:{score:{win:false,actions:50}},bearing:{score:{win:true,actions:60}}}
  const row={terrain:'abc',players:4,choices}
  const m=learn(init,[row,row])
  assert.equal(order(m,4)[0],'bearing')
  assert.equal(order(init,4)[0],'budget')
  assert.deepEqual(order(m,2),['budget'])
  assert.throws(()=>learn(m,[row,{...row,terrain:'other'}]))
  assert.throws(()=>learn(m,[{...row,choices:{budget:choices.budget}}]))
})
