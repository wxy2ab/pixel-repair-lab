import test from 'node:test'
import assert from 'node:assert/strict'
import {layoutFor,departure,assign,withhold,outlook,names} from './mistvale-evolution-bay-timing-policy.mjs'
import {aggregate} from './mistvale-evolution-bay-timing-observe.mjs'
import {layout,gate,risk} from './mistvale-evolution-bay-timing-refuge.mjs'
import {outcome} from './mistvale-evolution-bay-timing-failure.mjs'

const [tempo,reserve,counter]=names.map(k=>layoutFor(1,3,k))
const calm={round:6,hit:0,finish:false,nearby:0,threats:0,wounded:false,reach:3,wind:1,waves:1}
test('The same date and board give three different triggers as the missing evidence arrives',()=>{
  assert.deepEqual([tempo,reserve,counter].map(q=>departure(q,calm)),['first-stock',null,null])
  const stocked={...calm,wind:4,waves:4}
  assert.equal(departure(reserve,stocked),'mass')
  assert.equal(departure(counter,stocked),null)
  assert.equal(departure(counter,{...stocked,threats:1,nearby:1}),'counter')
  assert.equal(departure(reserve,{...stocked,reach:1}),null)
  assert.equal(departure(tempo,{...calm,reach:0,hit:1}),'opening')
})
test('A real volley can supersede waiting and all modes have a finite deadline',()=>{
  for(const q of [tempo,reserve,counter]){
    assert.equal(departure(q,{...calm,round:2,finish:true}),'volley')
    assert.equal(departure(q,{...calm,round:2}),null)
    assert.equal(departure(q,{...calm,round:q.latest,reach:0,waves:0}),'deadline')
    assert.ok(q.latest<q.start+q.span)
  }
  assert.throws(()=>layoutFor(1,3,'unknown'),/Unknown launch/)
})
test('The public supply and legal movement budget are evaluated anew each turn',()=>{
  const lord={id:1,x:0,hp:50},soldier={x:6,hp:30,mp:4},archer={x:7,hp:30,mp:4}
  const P={distance:(a,b)=>Math.abs(a.x-b.x),v7Context:()=>({chief:lord,ranked:[{goal:{x:15}}]}),
    stats:u=>({reach:1,hp:u.hp,mp:4}),v11Orders:{craft:s=>s.forge?{}:undefined}}
  const b={lord,s:{bag:{},forge:false},foes:[{u:{x:12},r:{mp:5,reach:2}}],friends:[soldier,archer]}
  const before=outlook(P,{round:6},b,tempo)
  assert.deepEqual([before.nearby,before.threats,before.reach,before.waves],[1,0,0,0])
  b.foes[0].u.x=4
  b.s.forge=true
  const after=outlook(P,{round:7},b,tempo)
  assert.deepEqual([after.nearby,after.threats,after.reach,after.waves],[1,1,2,1])
  soldier.acted=true
  b.s.bag.tailwind=1
  b.s.forge=false
  const now=outlook(P,{round:8},b,tempo)
  assert.deepEqual([now.reach,now.wind,now.possible],[1,1,false])
})
test('The healthiest adjacent shield and a distinct medic stay when threatened and rejoin a finishing volley',()=>{
  const P={distance:(a,b)=>Math.abs(a.x-b.x),formation:u=>u.role,stats:t=>t}
  const b={lord:{x:4},friends:[{x:3,id:2,hp:12,role:'line'},{x:5,id:3,hp:32,role:'armor'},
    {x:5,id:4,hp:22,heal:4},{x:6,id:5,hp:52,role:'line'}]}
  const alert={...calm,round:11,threats:2,nearby:3}
  assert.deepEqual(assign(P,b,tempo,alert,6),{ids:[3,4],save:0})
  assert.deepEqual(assign(P,b,tempo,{...alert,finish:true},6),{ids:[],save:0})
  assert.deepEqual(assign(P,b,counter,{...calm,round:11,wind:2,reach:1},6),{ids:[],save:1})
  assert.deepEqual(assign(P,b,tempo,{...calm,round:11},6),{ids:[],save:0})
})
test('Reservations never change the real inventory, the other side or allies outside the post',()=>{
  const v={bag:{tailwind:2,other:4},units:[{id:2,side:0,mp:5},{id:2,side:1,mp:3},{id:4,side:0,mp:6}]}
  const real=structuredClone(v),s=withhold(v,[2],1)
  assert.deepEqual(s.units[0],{id:2,side:0,mp:0,acted:true})
  assert.deepEqual(s.units.slice(1),v.units.slice(1))
  assert.deepEqual(s.bag,{tailwind:1,other:4})
  assert.deepEqual(withhold(s,[],1).bag,{other:4})
  assert.deepEqual(v,real)
})
test('A missing departure is not counted as an early one and repeated records cannot increase novelty',()=>{
  const t={arm:'timing-tempo',i:45,seat:1,players:3,planned:12,turns:7,repairs:0,
    diff:null,historical:[],repeats:[],uses:[],launched:null,first:null}
  const summary=aggregate([t,{...t,launched:8,reason:'race',repeats:['control']},
    {...t,launched:15,reason:'deadline',historical:['hold-pair']},{...t,launched:12,reason:'volley'}])
  const a=summary.all
  assert.deepEqual([a.n,a.never,a.earlier,a.later,a.same,a.deadline,a.observed],[4,1,1,1,1,1,2])
  assert.deepEqual([a.novel,a.duplicate,a.historical,summary.duplicates.length],[2,1,1,2])
})
test('An enemy outside one move can exert pressure with two or three moves',()=>{
  const api={distance:(a,b)=>Math.abs(a.x-b.x)}
  const board={foes:[{u:{x:0},r:{mp:4,reach:2}}]}
  const at=d=>risk(api,board,{x:d})
  assert.ok(at(6)>at(7)&&at(7)>at(11)&&at(11)>at(15))
  assert.equal(at(15),0)
  const q=layout(1,3)
  assert.equal(gate(q,{...calm,waves:2,nearby:1}),'pressure')
  assert.equal(gate(q,{...calm,waves:2,nearby:1,reach:1}),null)
  assert.equal(gate(q,{...calm,finish:true}),'volley')
})
test('A player eliminated before a later arena timeout is never treated as a survivor',()=>{
  const row={out:8,timeout:true,launch:null,own:[],win:false}
  assert.equal(outcome(row),'out-before-launch')
  assert.equal(outcome({...row,out:null}),'alive-at-timeout')
  assert.equal(outcome({...row,launch:7}),'out-without-attacking')
  assert.equal(outcome({...row,launch:7,own:[{removed:false}]}),'out-after-attacking')
  assert.equal(outcome({...row,launch:7,own:[{removed:true}]}),'out-after-kill')
  assert.equal(outcome({...row,win:true}),'won')
})
