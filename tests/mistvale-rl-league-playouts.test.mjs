import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {ledger,boardFields,seatFields,G,F} from '../scripts/mistvale-rl-league-ledger.mjs'

// The engine of the archive is on the training machine only. The preflight checks the branching on whole games.
const archive=new URL('../training/mistvale/evolution/inlet-selfplay-bank/page-0.json',import.meta.url)
const skip=existsSync(archive)?false:'the handoff archive is not here'

// A stand-in for the engine on a line of cells. A unit carries its own rank.
const M={
  mapOf:s=>s.map,
  stats:u=>u.rank,
  distance:(a,b)=>Math.abs(a.x-b.x),
  ecoStock:(s,k)=>s.stock[k],
  income:(s,k)=>10+k,
  projectLevel:(s,k)=>s.projects[k],
  ecoCount:(s,k)=>s.counts[k],
  capitalLevel:(s,k)=>1+k
}
const rank=(o={})=>({hp:40,mp:4,reach:1,attacks:[{damage:5,strikes:2,reach:1}],...o})
const unit=(side,x,o={},r={})=>({side,x,type:'spear',hp:30,rank:rank(r),...o})
const config={mode:'city',victory:'capture',fog:'all',size:3,richness:2,townLimits:{actions:2},races:[4,0,2]}
function state(seat=0){
  // Sides are counted from the seat to move, so the same physical seat has another side after a turn.
  const n=3,side=k=>(k-seat+n)%n,by=xs=>xs.map((_,i)=>xs[(i+seat)%n])
  return {round:6,seat,map:{limit:40,rules:{city:true,buildings:3,project:'normal'}},gold:by([50,70,0]),
    commands:by([{points:2},{points:0},{points:0}]),stock:by([{wood:4,stone:1},{gem:2},{}]),
    projects:by([3,1,0]),counts:by([3,2,0]),villages:{a:side(0),b:side(0),c:side(1),d:-1},
    eco:{owners:[side(1),-1],heritage:by([{level:1},null,null])},
    units:[
      unit(side(0),0,{type:'leader',hero:{level:3},hp:38},{hp:45,reach:3,attacks:[{damage:9,strikes:1,reach:3}]}),
      unit(side(0),2,{branch:'pike'}),unit(side(0),9,{gear:'ring'},{mp:6,mobility:{fly:true}}),
      unit(side(1),12,{type:'leader',hero:{level:2},hp:20}),unit(side(1),5,{},{heal:8}),
      // Fallen units and an empty seat leave no trace.
      unit(side(1),6,{hp:0}),unit(side(2),7,{hp:0})]}
}
const read=(row,seat,name)=>row[G+seat*F+seatFields.indexOf(name)]

test('the board record holds the whole board, seat by seat',()=>{
  const row=ledger(M,state(),config)
  assert.equal(row.length,G+3*F)
  const board=Object.fromEntries(boardFields.map((k,i)=>[k,row[i]]))
  assert.deepEqual(board,{round:6,left:34,limit:40,players:3,living:2,seat:0,city:1,eliminate:0,fogAll:1,fogSome:0,
    size:3,richness:2,actions:2,phase:1})
  const seat=k=>Object.fromEntries(seatFields.map(f=>[f,read(row,k,f)]))
  assert.deepEqual(seat(0),{alive:1,leader:1,leaderHp:38,leaderMax:45,leaderLevel:3,units:3,hp:98,maxHp:125,power:29,
    volley:9,heroes:1,heroLevels:3,ranged:1,fast:1,flying:1,healers:0,geared:1,promoted:1,gold:50,income:10,wood:4,
    stone:1,metal:0,gem:0,crystal:0,command:2,capital:1,buildings:3,project:3,heritage:1,complete:1,villages:2,
    // The healer five cells away reaches the leader in one turn, the other leader does not. One own unit is near.
    sources:0,foeNear:5,danger:10,guard:30,goalNear:3,strike:10,goalHp:20,turn:0,race:4})
  assert.equal(read(row,1,'healers'),1)
  assert.equal(read(row,1,'complete'),0)
  assert.equal(read(row,1,'units'),2)
  // The third seat has left the game. Only its faction is known.
  assert.deepEqual(seat(2),{...Object.fromEntries(seatFields.map(f=>[f,0])),race:2})
})

test('the record of a seat does not depend on whose turn it is',()=>{
  const own=ledger(M,state(0),config),later=ledger(M,state(1),config)
  assert.equal(later[boardFields.indexOf('seat')],1)
  for(let seat=0;seat<3;seat++)for(const f of seatFields){
    if(['turn','income','capital'].includes(f))continue
    assert.equal(read(later,seat,f),read(own,seat,f),`${f} of seat ${seat}`)
  }
  assert.deepEqual([0,1].map(k=>read(later,k,'turn')),[2,0])
  assert.deepEqual([0,1].map(k=>read(own,k,'turn')),[0,1])
})

test('a leader that cannot be found leaves zeros, and a broken board is refused',()=>{
  const s=state()
  s.units=s.units.filter(u=>u.side!==0||u.type!=='leader')
  const row=ledger(M,s,config)
  for(const f of ['leader','leaderHp','leaderLevel','foeNear','danger','guard'])assert.equal(read(row,0,f),0)
  assert.equal(read(row,0,'alive'),1)
  s.units[0].hp=NaN
  s.gold[0]=NaN
  assert.throws(()=>ledger(M,s,config),/Invalid board record/)
})

test('a pick needs more wins than the usual choice',{skip},async()=>{
  const {best}=await import('../scripts/mistvale-rl-league-playout-worker.mjs')
  assert.equal(best(['a','b','c'],[1,3,3],'c'),'c')
  assert.equal(best(['a','b','c'],[1,3,3],'a'),'b')
  assert.equal(best(['a','b','c'],[0,0,0],'b'),'b')
})
