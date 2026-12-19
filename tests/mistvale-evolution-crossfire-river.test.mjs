import {test} from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {policyModules} from '../scripts/mistvale-v13-auto-export.mjs'
import {record} from '../scripts/mistvale-evolution-bastion-river-gate.mjs'
import {assemble,learn,refill} from '../scripts/mistvale-evolution-crossfire-river-learn.mjs'
import {assess,next,pick,select} from '../scripts/mistvale-evolution-crossfire-river-cycle.mjs'
import {targets} from '../scripts/mistvale-evolution-crossfire-river-repeat.mjs'
import {stalled} from '../scripts/mistvale-evolution-crossfire-river-run.mjs'
import {interpolate} from '../scripts/mistvale-evolution-crossfire-river-shift.mjs'

const champion={schema:1,stage:0,heads:{}},source=digest('fixed')
const old={...champion,stage:1,heads:{strategy:{trees:[['achoice_guard',0,0,1]],margin:.25}}}
const history=[record({source,champion,candidate:old})]
const prior={champion,through:1,history,source,tip:digest(history)}
const submitted={...old,stage:2}
function sample(i,good,kind='assist'){
  return {kind,seed:i+1,stage:1+i%6,at:5,naturalIndex:0,rooted:true,choice:1,
    a:kind==='assist'?{choice_debuff:1,finish:good?.2:.1}:{choice_heal:1,lord:+!good},
    b:{choice_direct:1},gain:good?.6:-.6,swing:good?1:-1}
}
const data=Array.from({length:36},(_,i)=>sample(i,i<18))
test('only observed tactical menus on a natural history cast one vote per map',()=>{
  const head=learn(data,'assist')
  assert.equal(head.edges.length,1)
  const edge=head.edges[0]
  assert.deepEqual(edge.rule,{side:'a',key:'finish',cut:.1,low:false})
  assert.equal(edge.maps,18)
  assert.equal(edge.gain,18)
  const extras=[...data,...data,...data.map(t=>({...t,at:12,swing:1}))]
  assert.deepEqual(learn(extras,'assist').edges,head.edges)
  assert.equal(learn(data.map(t=>({...t,rooted:false})),'assist').edges.length,0)
  assert.equal(learn(data.map(t=>({...t,naturalIndex:1})),'assist').edges.length,0)
  assert.equal(learn(data.map(t=>({...t,stage:1})),'assist').edges.length,0)
  assert.throws(()=>learn([{...data[0],seed:0x80000000}],'assist'))
  assert.throws(()=>learn(data,'strategy'))
})
test('controller is portable and threshold ties, unrelated actions and heads stay natural',()=>{
  const w=assemble(champion,2,learn(data,'assist'))
  assert.deepEqual(policyModules(w),[])
  assert.deepEqual(Object.keys(w.heads),['assist'])
  const M=runtime(),options=[{x:data[0].b},{x:{choice_buff:1,finish:.8}},
    {x:{choice_debuff:1,finish:.1}}]
  assert.equal(M.v13AutoPick('assist',options,w),0)
  options[2].x.finish=.101
  assert.equal(M.v13AutoPick('assist',options,w),2)
  assert.equal(M.v13AutoPick('opening',options,w),0)
  assert.equal(M.v13AutoPick('strategy',options,w),0)
  assert.equal(M.v13AutoPick('assist',options.toReversed(),w),0)
})
test('a real queue miss initiates tactical learning, not an empty or repeated strategy arm',()=>{
  const more=[...data,...data.map((t,i)=>sample(i+36,t.swing>0,'opening'))]
  const r=refill({prior,submitted,data:more})
  assert.equal(r.original.action,'request-different-policy')
  assert.deepEqual(r.original.options[0].duplicates,[1])
  assert.equal(r.reason,'training-refill')
  assert.equal(r.models.length,2)
  assert.ok(r.models.every(m=>!m.heads.strategy))
  assert.deepEqual(r.queue.map(t=>t.action),['training-screen','training-screen','request-different-policy'])
  assert.equal(refill({prior,submitted,data:[]}).reason,'no-supported-replacement')
  assert.equal(refill({prior,submitted:r.models[0],data:more}).reason,'already-fresh')
})
test('sampling is deterministic by assignment, with no result-based selection',()=>{
  const jobs=[4,2,3,2,4,3].map((sides,i)=>({i,seat:0,rival:'champion',config:{seed:5+i,sides}}))
  assert.deepEqual(select(jobs.toReversed(),1).map(t=>t.i),[0,1,2])
  assert.deepEqual(select(jobs.map(t=>({...t,win:!!(t.i%2)})),1).map(t=>t.i),[0,1,2])
  assert.throws(()=>select(jobs.filter(t=>t.i!==0),2))
  assert.throws(()=>select(jobs.map(t=>({...t,rival:'previous'})),1))
  assert.throws(()=>select(jobs.map(t=>({...t,config:{...t.config,seed:0x80000000}})),1))
})
const outcome=(win,hash,timeout=false)=>({win,hash,timeout,turns:10,attacks:10,score:win?1:-1})
function game(i,swing){
  return {i,seed:10+i,seat:0,first:swing?{offset:i}:null,base:outcome(swing<0,'a'+i),
    candidate:outcome(swing>0,(swing?'b':'a')+i)}
}
const board=swing=>Array.from({length:12},(_,i)=>game(i,i<3?swing:0))
test('no selected score substitutes for an independent screen, prioritize wins and extra timeouts',()=>{
  const win=assess(board(1)),loss=assess(board(-1)),flat=assess(board(0))
  const slower=board(1)
  slower[5].candidate=outcome(false,'other',true)
  const timeout=assess(slower)
  assert.equal(timeout.reason,'more-timeouts')
  assert.equal(pick([timeout,loss,win].map((stats,index)=>({index,stats}))),2)
  assert.equal(next(win,loss),'retrain-for-transfer')
  assert.equal(next(win,win),'repeat-on-more-training-maps')
  assert.equal(next(win,flat),'increase-tactical-coverage')
  assert.equal(next(timeout,win),'rotate-tactical-family')
})
test('native audit includes every improved and spoiled game or a changed neutral control',()=>{
  const neutral={...game(7,0),first:{offset:80}}
  const first={stage:32,results:[{index:0,rows:[game(1,1),game(2,-1),neutral]},{index:1,rows:[neutral]}]}
  const second={stage:33,results:[{index:0,rows:[game(1,0)]}]}
  assert.deepEqual(targets({first,second}).map(t=>t.reason),['win','loss','changed-control'])
})
test('shift ignores the second panel and never repeats an existing threshold',()=>{
  assert.ok(stalled([{net:0},{net:-1}]))
  assert.ok(!stalled([{net:1},{net:0}]))
  assert.ok(!stalled([{net:0}]))
  const record=(margin,net,changed=20,timeouts=0)=>({margin,net,changed,timeouts,games:32})
  const history=[record(0,4),record(2,3),record(4,7),record(6,-2)]
  const ranked=interpolate(history)
  assert.deepEqual(ranked.map(t=>t.margin),[3,1])
  assert.deepEqual(interpolate([...history,record(3,6)]).map(t=>t.margin),[1])
  assert.equal(interpolate([record(2,1,5),record(4,3)]).length,0)
  assert.equal(interpolate([record(2,1,20,4),record(4,3)]).length,0)
})
