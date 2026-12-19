import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {dir,mode,gate,readEvidence} from '../scripts/mistvale-evolution-rendezvous-gate.mjs'

const menu=(sides,city)=>[{x:{sides,city:+!city}},{x:{sides,city}},{x:{sides,city}}]
test('public rules use the first selected option, not keep, identities or future outcomes',()=>{
  const hidden={get seed(){throw Error('seed')},get seat(){throw Error('seat')},
    get score(){throw Error('score')},get outcome(){throw Error('future')}}
  for(const n of [2,3,4])for(const city of [0,1]){
    const plans=menu(n,city)
    Object.setPrototypeOf(plans[2].x,hidden)
    assert.equal(mode(n,'edit-strike',plans,2),false)
    assert.equal(mode(n,'edit-axis',plans,2),n===4||!city)
    assert.equal(mode(n,'edit-capital',plans,2),n===4)
    for(const k of ['edit-army','edit-upgrade','edit-promote'])
      assert.equal(mode(n,k,plans,2),true)
    assert.equal(mode(n,'edit-axis',plans,0),false)
    assert.equal(mode(n,'edit-axis',plans,3),false)
  }
  assert.equal(mode(4,'edit-axis',menu(2,1),1),false)
  assert.equal(mode(2,'edit-axis',menu(2,undefined),1),false)
})

test('accepted decisions follow the whole shared suffix, including later attacks',()=>{
  const calls=[],choices=[0,2,1,0,1]
  const decide=gate((kind,p,n)=>{assert.equal(n,0);calls.push(kind);return choices.shift()},3)
  const kinds=['strike','army','strike','axis','capital'].map(k=>'edit-'+k)
  assert.deepEqual(kinds.map(k=>decide(k,menu(3,1))),[0,2,1,0,1])
  assert.deepEqual(calls,kinds)
})
test('a rejected first decision can never re-enter an edited trajectory',()=>{
  let calls=0
  const decide=gate(()=>{calls++;return 1},4)
  assert.equal(decide('edit-strike',menu(4,0)),0)
  assert.equal(decide('edit-upgrade',menu(4,0)),0)
  assert.equal(calls,1)
  assert.throws(()=>decide('edit-army',menu(4,1),1),/natural/)
  for(const invalid of [NaN,undefined,-1,3,1.2])
    assert.throws(()=>gate(()=>invalid,4)('edit-axis',menu(4,0)),/Invalid shared/)
})
test('the portable closure and explicit player count agree with no shared memory between games',()=>{
  const portable=Function(mode.toString()+'\n'+gate.toString()+'\nreturn gate')()
  const city=portable(()=>1),war=portable(()=>1)
  assert.equal(city('edit-axis',menu(3,1)),0)
  assert.equal(war('edit-axis',menu(3,0)),1)
  assert.equal(city('edit-army',menu(3,0)),0)
  assert.equal(war('edit-strike',menu(3,1)),1)
  assert.equal(portable(()=>1)('edit-capital',menu(4,1)),1)
})

test('adaptive driver invalidates a queued command only when the gate changes a purchase',()=>{
  const M={
    v4Visible:v=>v,townLimits:()=>({}),mapOf:()=>({rules:{city:true}}),
    v7Context:()=>({chief:null}),v1311Strike:()=>false,
    recruitTypes:()=>['slow','fast'],twilightUnit:(s,u)=>u,
    stats:u=>({cost:10,mp:u.type==='slow'?4:7,hp:20,reach:2,
      mobility:{},attacks:[{damage:2,strikes:2}]})
  }
  const v={round:4,gold:[25,12],units:[]}
  const a={kind:'recruit',type:'slow',x:1,y:2,z:0}
  for(const accepted of [true,false]){
    let count=0
    function parent(){
      const queue=++count===1?[a,{kind:'cached'}]:[{kind:'fresh'}]
      return {next:()=>queue.shift()}
    }
    const decide=gate(()=>1,2)
    if(!accepted)assert.equal(decide('edit-axis',menu(2,1)),0)
    const driver=adaptiveDriver(M,parent,v,{memory:{}},decide)
    assert.deepEqual(driver.next(v),accepted?{...a,type:'fast'}:a)
    assert.deepEqual(driver.next(v),{kind:accepted?'fresh':'cached'})
    assert.equal(count,accepted?2:1)
  }
})

test('frozen retrospective evidence covers disjoint whole maps and only complete trajectories',
  {skip:!existsSync(join(dir,'history','summary.json'))},()=>{
    const {plan,summary,rows}=readEvidence()
    assert.equal(plan.retrospective,true)
    assert.deepEqual(plan.sources.map(t=>t.index),[0,1,2,1,2,3,4,5,6,7,8,9])
    assert.equal(new Set(rows.map(t=>t.terrain)).size,432)
    for(const r of rows){
      assert.deepEqual(r.results.gate,r.results[r.selected])
      if(!r.first)assert.equal(r.selected,'base')
      else assert.equal(r.selected==='shared',
        mode(r.players,r.first.kind,menu(r.players,r.first.city),1))
    }
    for(const [key,games,wins] of [['search',324,[101,104,114]],['dev',972,[308,339,351]]]){
      const {all}=summary[key]
      assert.equal(all.games,games)
      assert.deepEqual(Object.values(all.arms).map(t=>t.wins),wins)
    }
  })
