import test from 'node:test'
import assert from 'node:assert/strict'
import {selected,observe,cause,threat,metrics} from '../scripts/mistvale-evolution-inlet-lance-breakwater-diagnose.mjs'

const eq=assert.deepEqual
const arms=['base','guild','line','caravan','foundry']
const ys=Object.fromEntries(arms.map(k=>[k,{win:false,timeout:true}]))
test('only complete five-arm failures with a common delayed decision are admitted',()=>{
  const view={x:{},now:{},incumbent:'base',c:{slots:2}}
  eq(selected(view,ys),true)
  for(const incumbent of ['caravan','foundry'])eq(selected({...view,incumbent},ys),false)
  eq(selected({...view,now:null},ys),false)
  eq(selected(view,{...ys,foundry:{win:true}}),false)
  const {line,...partial}=ys
  assert.throws(()=>selected(view,partial))
  assert.throws(()=>selected(view,{...ys,line:{}}))
})
test('visibility, distance warnings, legal fire and weapon validation remain distinct',()=>{
  const own=[{id:1,x:0,type:'leader'},{id:2,x:1,type:'armor'},{id:3,x:2,type:'healer'}]
  const hostile=[{id:4,x:3,side:1},{id:5,x:2,side:2},{id:6,x:1,side:3}]
  const v={config:{seed:0},side:0,round:7,fog:true,units:[...own,...hostile].map(t=>({hp:8,side:0,...t}))}
  const M={distance:(a,b)=>Math.abs(a.x-b.x),explored:(s,u)=>u.id!==6,
    stats:u=>({hp:12,reach:2,mp:2,attacks:[{},{}],heal:u.id===3?2:0}),
    formation:u=>u.type,inReach:(v,t,l)=>t.id===5,targets:()=>[4,5],
    preview:(s,id,target,w)=>target===4&&w===1}
  const q=observe(M,v)
  eq([q.visible,q.incoming,q.fronts,q.direct,q.healer,q.shield],[2,2,2,1,true,true])
  eq([q.fire,q.focus,threat(q)],[1,2,'multipleSides'])
  eq(observe({...M,targets:()=>[]},v).fire,0)
  eq(observe({...M,preview:()=>null},v).fire,0)
  eq(observe({...M,explored:()=>false},v).visible,0)
  assert.throws(()=>observe(M,{...v,config:{seed:312}}))
  assert.throws(()=>observe(M,{...v,side:1}))
})
test('a timeout after elimination remains a fatal event, and an alive timeout is distinct',()=>{
  const lost={kind:'hostile-attack',round:12}
  eq(cause(lost,12,true),'hostile-attack')
  eq(cause(null,null,true),'aliveAtTimeout')
  const q={round:11,visible:2,contact:true,incoming:0,direct:0,fronts:0,fire:0,focus:0,low:false,vulnerableLord:false}
  const end={...q,incoming:3,fronts:1}
  const a={terrain:'t',turns:[{begin:q,end,attackers:2,damage:30}],reason:lost.kind,lost,
    out:12,rounds:50,timeout:true,endings:ys}
  const b={...a,reason:'aliveAtTimeout',out:null,lost:null,turns:[{begin:q,end:q,damage:0}]}
  const t=metrics([a,b])
  eq([t.n,t.boards,t.timeout,t.outAtTimeout,t.lordLost,t.newDanger],[2,1,2,1,1,1])
  eq(t.end.converging,{n:1,hurt:1,fatal:1})
  eq([t.rounds.lordLost,t.rounds.game,t.lastMultipleAttackers],[12,50,1])
})
