import test from 'node:test'
import assert from 'node:assert/strict'
import {labels} from '../scripts/mistvale-evolution-inlet-tide-archive.mjs'
import {inspect} from '../scripts/mistvale-evolution-inlet-tide-board.mjs'
import {arrival,field} from '../scripts/mistvale-evolution-inlet-tide-field.mjs'
import {predict,policyFeatures} from '../scripts/mistvale-evolution-inlet-tide-sense.mjs'
import {attempt,play} from '../scripts/mistvale-evolution-inlet-tide-learn.mjs'
import {choose,feedback} from '../scripts/mistvale-evolution-inlet-tide-cycle.mjs'
import {vote,weights} from '../scripts/mistvale-evolution-inlet-tide-lead.mjs'
import {decide} from '../scripts/mistvale-evolution-inlet-tide-guard.mjs'
import {reinforce} from '../scripts/mistvale-evolution-inlet-tide-volley.mjs'
const eq=assert.deepEqual

test('five activations follow physical seat rotation, excluding earlier shots',()=>{
  const sample={seat:1,offset:10,x:{round:8,groups:[{}, {}, {}]}}
  const events=[[9,8,0,1],[10,8,1,0],[14,8,2,1],[15,9,0,2],[50,13,0,1],[51,13,1,0],[52,13,2,1]]
  const result=labels(sample,events.map(([offset,r,from,to])=>({offset,r,from,to,at:offset,lord:+(from===0)})))
  eq(result,[{hits:1,other:0,out:0,lord:0,first:{at:14,turn:1}},
    {hits:1,other:1,out:1,lord:1,first:{at:50,turn:5}}])
})
test('hidden terrain, units, enemy inventory and seed cannot change public features',()=>{
  const units=[0,1,2].map(side=>({type:'leader',x:side*3,y:0,side,hp:40}))
  const map={w:7,h:3,tiles:['.......','.......','.......'],spawns:structuredClone(units)}
  const v={round:8,units,fog:true,gold:[0,3,4],config:{seed:9}}
  const M={mapOf:()=>map,explored:(_,p)=>p.x<4,stats:()=>({hp:42,reach:1,mp:4,attacks:[{strikes:2,damage:6}]}),
    formation:()=>'line',skillEffects:s=>({list:[{power:s.units.length},{power:-3}]}),favoredTime:()=>false}
  const a=inspect(M,v)
  v.gold[2]=500;v.config.seed=30;units[2].x=5;units[2].hp=1;map.tiles[0]='....wwm'
  eq(a,inspect(M,v))
  eq(a.groups[0].units[0].slice(12,14),[2,-3])
  const targets=field(a)
  eq(targets.length,2)
  for(const t of targets){eq(t.x.length,88);assert.ok(t.x.every(Number.isFinite))}
  const m={kind:'teams',w:Array(5).fill(Array(88).fill(0)),aim:Array(48).fill(0)}
  const out=predict(m,targets[0])
  eq(out.at,targets[0].refs[0]);eq(out.inbound,.5)
  eq(policyFeatures(m,targets).length,20)
  assert.throws(()=>predict(m,{...targets[0],x:[0]}),/width/)
  assert.throws(()=>field({...a,ground:'?'}),/dimensions/)
})
test('land arrival ignores blockers and permits a cheaper later path',()=>{
  const edges=new Int32Array(30).fill(-1)
  edges.set([1,2]);edges.set([3,4],6);edges.set([3,4],12)
  eq([...arrival({edges,cost:[1,4,2,2,0]},[0])],[0,4,2,4,101])
})
test('an early commitment never asks for the alternate future',()=>{
  const model={kind:'plain',margin:0,start:Array.from({length:8},(_,i)=>Array(56).fill(+(i===0)))}
  eq(play(model,{x:Array(111).fill(1)},()=>assert.fail()),'caravan')
  const all=Object.fromEntries(['table','hex','intent','purse','plain'].map(k=>[k,'foundry']))
  eq(vote(weights([]),2,all,()=>assert.fail()),'foundry')
  eq(vote(weights([]),3,{...all,hex:'wait',table:'wait'},()=>({ ...all,hex:'guild',table:'guild'})),'guild')
})
test('only a fully paid search result may count and an early stop cannot read a spare arm',()=>{
  const model={fixed:['caravan','guild']},base={actions:10,win:false},caravan={...base,actions:20}
  const results={base,caravan,get guild(){assert.fail('unexpected second call')}}
  eq(attempt(model,{results}).tries,1)
  caravan.actions=21;caravan.win=true
  eq(attempt(model,{results}).hit,0)
  caravan.actions=20
  eq(attempt(model,{results}).hit,1)
  caravan.actions=8;caravan.win=false
  const check=actions=>attempt(model,{results:{base,caravan,guild:{win:true,actions}}})
  eq([check(12).hit,check(13).hit,check(13).spent],[1,0,20])
})
test('cycle and independent votes can both reset, and retain successful search alternatives',()=>{
  const base={win:true,timeout:false,hash:'a'},lost={win:false,timeout:false,hash:'b'}
  const routes={base:'base',hex:'base',plain:'base',table:'base',purse:'base',intent:'base',cycle:'lost'}
  const ok={first:'guild',second:null,hit:1,tries:1,switched:0,spent:8}
  const calls={table:ok,hex:ok,plainFixed:ok,intentFixed:ok,plain:ok,intent:ok,cycle:{...ok,hit:0}}
  const row={i:1,n:2,seat:0,routes,calls,results:{base,lost}}
  const live=choose([[row],[row]],'live'),search=choose([[row],[row]],'search')
  eq([live.strategy,live.reason,search.strategy,search.reason],['base','reset','table','reset'])
  const bad={vote:{wins:5,timeout:2},base:{wins:5,timeout:1}}
  eq(decide(live,[]),'cycle-reset')
  eq(decide({},[bad,bad]),'vote-reset')
  eq(decide({},[bad]),'vote')
  const t={...row,results:{base:lost,guild:base,lost}}
  const result=feedback(t,row)
  eq([result.attempts,result.weight,result.saves],[['guild'],2,true])
})
test('trade for a flying reinforcement only if a quoted sale closes the funding gap',()=>{
  const M={v4Visible:s=>s,recruitTypes:()=>['wispwing'],recruitCells:()=>[{x:1,y:1}],
    stats:()=>({cost:18}),twilightUnit:()=>({}),townBlocked:()=>false,ecoStock:()=>({stone:6,metal:3}),
    economy:{quote:(_,a)=>({gold:a.amount})}}
  const v={eco:{},round:2,gold:[15]}
  eq(reinforce(M,v,3,false),{kind:'economy',op:'sell',type:'stone',amount:3})
  eq(reinforce(M,v,3,true),undefined)
  v.gold[0]=14;eq(reinforce(M,v,3,false),undefined)
  v.gold[0]=18;eq(reinforce(M,v,3,true).type,'wispwing')
})
