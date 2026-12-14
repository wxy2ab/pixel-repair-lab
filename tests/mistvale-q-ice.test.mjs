import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v6-runtime.mjs'

const pos=(x,y,z=0)=>({x,y,z})
const unit=(type,x,y,side=0)=>({type,side,...pos(x,y)})
const pass=()=>({kind:'end'})

// A scratch map with one lake, two remote lamps and no unrelated objectives.
function board({far=false,prism=false,cracks=4}={}){
  const tiles=['.k..............','.........ww.....','......www.......','.........v......',
    '................','................','..............k.','................']
  const other=tiles.map((r,i)=>i===3?r:'.'.repeat(16))
  const layers=[tiles,other,other.slice()].map((tiles,z)=>({w:16,h:8,z,tiles}))
  M.chapters[12]={
    ...layers[0],layers,realms:[0,1,2],mission:'beacons',fieldwork:'ice',limit:15,
    beacons:[0,1,2].map(z=>pos(9,3,z)),beaconTurns:2,
    portals:[{kind:'cave',a:pos(3,2),b:pos(1,3,1)},{kind:'wind',a:pos(far?14:5,5),b:pos(1,3,2)}],
    spawns:[unit('leader',1,0),unit('leader',14,6,1),unit('archer',2,3),unit('coral',6,3),
      unit('rider',4,5),unit('ironwall',3,1),unit('mage',1,5)],
    treasure:{...pos(8,6),item:'aurora'},loot:[{...pos(3,3),item:'prism'}],
    gold:[0,0],waves:[],recruits:[],enemies:[],veterans:[]
  }
  const s=M.newGame(12,321,[],prism?{prism:1}:undefined)
  s.fieldwork.cracks=cracks
  s.round=1+Math.ceil(cracks/2)
  assert.ok(M.valid(s))
  return s
}

function play(s,base=pass){
  const next=M.iceOrders(s,base)
  for(let i=0;i<40;i++){
    const view=structuredClone(s)
    for(const key of ['seed','rng'])Object.defineProperty(view,key,{get(){assert.fail(key)},configurable:true})
    const a=next(view)
    for(const key of ['seed','rng'])Object.defineProperty(view,key,{value:s[key]})
    assert.deepEqual(view,s)
    s=structuredClone(s)
    assert.ok(a&&M.act(s,a),JSON.stringify(a))
    assert.ok(M.valid(s))
    if(a.kind==='end'){
      assert.equal(M.iceRisk(s).damage,0)
      assert.ok(M.act(s,pass()))
      assert.ok(M.valid(s))
      assert.equal(s.phase,'playing')
      return s
    }
  }
  assert.fail('The ice driver did not end its turn')
}

test('An unprotected empty realm can freeze the map at enemy turn end',()=>{
  const s=board()
  assert.equal(M.iceOrders({},pass),pass)
  assert.equal(M.iceRisk(s).damage,2)
  assert.ok(M.act(s,pass())&&M.act(s,pass()))
  assert.equal(s.reason,'frozen')
  assert.ok(M.valid(s))
})

test('Ice orders collect the prism and cross both open gates on cloned boards',()=>{
  const s=play(board())
  assert.ok(s.taken.includes(0))
  assert.deepEqual(M.iceRisk(s),{gaps:[],prism:true,damage:0})
  assert.equal(s.fieldwork.cracks,4)
})

test('A prism covers a distant gate until relief arrives, even if the base driver tries to remove it',()=>{
  let refused=false
  const first=play(board({far:true,prism:true}),s=>{
    const u=s.units.find(u=>u.gear==='prism'&&!u.acted)
    if(!u)return pass()
    refused=true
    return {kind:'unequip',id:u.id}
  })
  assert.ok(refused)
  assert.deepEqual(M.iceRisk(first),{gaps:[2],prism:true,damage:0})
  const second=play(first)
  assert.deepEqual(M.iceRisk(second).gaps,[])
  assert.equal(second.fieldwork.cracks,4)
})

test('V5 can finish normal orders after ice deployments without reading private randomness',()=>{
  const s=board({cracks:0})
  assert.equal(play(s,M.v5Driver(s,0)).fieldwork.cracks,0)
})
