import test from 'node:test'
import assert from 'node:assert/strict'
import {clear,release} from '../scripts/mistvale-evolution-tideline-gate.mjs'
import {conditional} from '../scripts/mistvale-evolution-tideline-repeat.mjs'

function position(){
  const home={x:0,y:0,type:'leader',hp:50},wall={x:1,y:0,id:3,hp:24,mp:3}
  const p={x:2,y:0,z:0,cost:1}
  const v={round:5,units:[home,wall],phase:'playing',gold:[40]}
  const M={recruitCells:v=>v.cells??[],townLimits:()=>({actions:1}),
    v4Visible:v=>v,mapOf:()=>({w:4,h:1,tiles:['kc..']}),
    moves:()=>[{...p,path:[p]}],v7Context:()=>({ranked:[]}),
    distance:(a,b)=>Math.abs(a.x-b.x),canScreen:()=>false,evasion:()=>40,
    stats:()=>({mp:3,reach:2}),v11Orders:{move:(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y})}}
  return {M,v}
}
test('only vacate occupied ramparts and never displace a necessary defender',()=>{
  const {M,v}=position()
  assert.deepEqual(clear(M,v),{kind:'move',id:3,x:2,y:0})
  assert.equal(clear({...M,atCapacity:()=>true},v),undefined)
  assert.equal(clear(M,{...v,cells:[{x:1,y:0}]}),undefined)
  assert.equal(clear({...M,wildAt:()=>true},v),undefined)
  v.units.push({x:3,y:0,side:1,hp:20})
  assert.equal(clear(M,v),undefined)
})
test('check the real vacancy after moving and return control if the purchase is unavailable',()=>{
  const {M,v}=position(),pass={kind:'end'},records=[],events=[]
  const step=release(M,{notify:e=>events.push(e)},()=>({next:()=>pass}),a=>records.push(a),{until:12,role:'company'})(v)
  assert.equal(step.next(v).kind,'move')
  assert.equal(step.next(v),pass)
  assert.equal(records[0].open,0)
  assert.equal(events.length,1)
})
test('do not activate later using information from a future round',()=>{
  const {M,v}=position(),seen=[]
  const idle=()=>({next:()=>({kind:'end'})})
  const policy=conditional(M,{notify:()=>assert.fail()},idle,a=>seen.push(a),{until:12})
  for(const round of [4,5,6]){
    const turn=policy({...v,round,cells:round===5?[{}]:[]})
    assert.equal(turn.next().kind,'end')
  }
  assert.deepEqual(seen,[{round:5,activate:false}])
})
