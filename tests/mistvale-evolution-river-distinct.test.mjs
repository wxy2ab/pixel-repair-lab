import assert from 'node:assert/strict'
import test from 'node:test'
import {coverage,distinct,menus,signature,structure} from '../scripts/mistvale-evolution-river-distinct.mjs'
import {strategyMenu} from '../scripts/mistvale-evolution-support.mjs'

function candidate(stage,margin=.25){
  return {schema:1,stage,strategyLimit:1,heads:{
    strategy:{trees:[['achoice_battery',0,0,['bchoice_levy',0,0,['arisk',0,1,0]]]],margin}
  }}
}
const root=(seed,win=false)=>({seed,seat:0,base:{win}})
function sample(seed,at,choice='battery',swing=0){
  const options=strategyMenu({round:5,left:29,slot:6,troops:4,threats:0,heroes:0,shooters:2,hall:0,
    contact:0,risk:0,pressure:0,foes:1,army:1,local:.5,promoted:0,eliminate:1,cash:.4})
  const i=options.findIndex(p=>p.name===choice)
  assert.equal(options[0].name,'levy')
  assert.ok(i>0)
  return {seed,seat:0,at,choice:i,swing,kind:'strategy',rooted:true,naturalIndex:0,b:options[0].x,a:options[i].x}
}

test('Compare deployed parameters independent of stage, documentation, object order and inactive heads',()=>{
  const first=candidate(1),other=candidate(14)
  other.heads={opening:{trees:[],margin:1},strategy:{margin:.25,trees:first.heads.strategy.trees}}
  assert.equal(signature(first),signature({...other,note:'new experiment',program:null}))
  assert.deepEqual(structure({...first,strategyLimit:0}),{heads:{}})
  assert.equal(signature({...first,screen:{min:2}}),signature({...other,screen:{early:false,min:2}}))
  for(const changed of [candidate(1,.26),{...first,strategyLimit:2},{...first,strategyTurns:1},
    {...first,scout:{radius:8}},{...first,field:{school:{reserve:5}}}]){
    assert.notEqual(signature(first),signature(changed))
  }
  const windy={wind:1,horn:0,armor:0,force:4,commit:115}
  const withWind=plan=>({...first,program:{split:'city',cut:0,left:null,right:plan}})
  assert.equal(signature(withWind(windy)),signature(withWind({...windy,note:'training metadata'})))
  assert.notEqual(signature(withWind(windy)),signature(withWind({...windy,force:5})))
  assert.throws(()=>signature({...first,rogue:1}),/Unsupported/)
  assert.throws(()=>signature(candidate(1,NaN)),/Invalid/)
})

test('Historical duplicate detection survives gaps, consecutive alerts require adjacent stages',()=>{
  const s=distinct([candidate(1),candidate(2,.2),candidate(3),candidate(4),candidate(5),candidate(7)])
  assert.equal(s.unique,2)
  assert.equal(s.duplicates,4)
  assert.deepEqual(s.groups[0].stages,[1,3,4,5,7])
  assert.deepEqual(s.rows.map(r=>r.previous),[null,null,1,3,4,5])
  assert.deepEqual(s.rows.map(r=>r.streak),[1,1,1,2,3,1])
  assert.deepEqual(s.alerts,[5])
  assert.throws(()=>distinct([candidate(3),candidate(3)]),/increasing/)
})

test('Count all training maps, measuring only the first sampled switch and separating original wins',()=>{
  const roots=[root(1),root(2,true),root(3),root(4,true),root(5)]
  const samples=[sample(1,3,'battery',1),sample(1,1,'guard'),sample(2,1,'battery',-1),
    sample(3,2,'battery',1),sample(3,2,'battery',1),{...sample(4,3),rooted:false}]
  const boards=menus(roots,samples),s=coverage(candidate(1),boards)
  assert.deepEqual(s.all,{maps:5,withMenu:3,nodes:4,switches:3,observed:2,missing:1,gained:1,lost:1})
  assert.deepEqual(s.originalWins,{maps:2,withMenu:1,nodes:1,switches:1,observed:1,missing:0,gained:0,lost:1})
  assert.equal(s.originalLosses.missing,1)
  assert.equal(coverage(candidate(2),menus(roots,samples.toReversed())).signature,s.signature)
  assert.notEqual(signature(candidate(1)),signature(candidate(1,.4)))
  assert.equal(coverage(candidate(1,.4),boards).signature,s.signature)
  assert.equal(coverage(candidate(1,.5),boards).all.switches,0)
  assert.equal(coverage({...candidate(1),strategyLimit:0},boards),null)
})

test('Reject evaluation seeds, invalid labels and mismatches in the reconstructed menu',()=>{
  const r=root(3),a=sample(3,2)
  assert.throws(()=>menus([root(0x80000000)],[]),/training seed/)
  assert.throws(()=>menus([r,r],[]),/Repeated/)
  assert.throws(()=>menus([r],[{...a,seat:2}]),/Unknown/)
  assert.throws(()=>menus([r],[{...a,naturalIndex:1}]),/V13.12/)
  assert.throws(()=>menus([r],[{...a,swing:-1}]),/Impossible/)
  assert.throws(()=>menus([r],[a,{...a,swing:1}]))
  assert.throws(()=>menus([r],[{...a,b:{...a.b,parentValue:123}}]),/natural/)
  assert.throws(()=>menus([r],[{...a,a:a.b}]),/alternative/)
})
