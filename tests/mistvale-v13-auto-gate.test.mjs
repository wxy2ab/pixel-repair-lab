import assert from 'node:assert/strict'
import test from 'node:test'
import {evaluate,stagnation} from '../scripts/mistvale-v13-auto-gate.mjs'

const result=(extra={})=>({win:false,timeout:false,score:0,turns:20,attacks:40,...extra})
const panel=(row,n=64)=>Array.from({length:n},(_,seed)=>({
  seed,base:result(),candidate:result(),...row(seed)
}))

test('Win evidence can stand alone, and the gate is reproducible after resuming workers',()=>{
  const rows=panel(i=>({base:result({win:i>=48,score:i>=48?.95:-.25}),
    candidate:result({win:i<16||i>=48,score:i<16||i>=48?.6:-.95})}))
  const g=evaluate(rows)
  assert.equal(g.reason,'wins')
  assert.ok(g.promote&&g.deltaCI[0]>0&&g.scoreCI[0]<0)
  assert.equal(g.delta,.25)
  assert.equal(g.gained,16)
  assert.deepEqual(g,evaluate(rows.toReversed()))
  assert.deepEqual(g,JSON.parse(JSON.stringify(g)))
})

test('A supported score gain can break a win tie, but never a net win loss',()=>{
  const rows=panel(i=>({base:result({win:i<2,score:i<2?.6:-.9}),
    candidate:result({win:i===1||i===2,score:i===1||i===2?.8:-.4})}))
  const g=evaluate(rows)
  assert.ok(g.promote&&g.scoreCI[0]>0)
  assert.equal(g.reason,'score')
  assert.equal(g.delta,0)
  assert.equal(g.gained,1)
  assert.equal(g.lost,1)
  rows[2].candidate=result({score:-.4})
  assert.equal(evaluate(rows).promote,false)
})

test('Repeated observations, small panels and isolated lucky maps cannot promote',()=>{
  const rows=panel(()=>({candidate:result({win:true,score:1})}))
  for(const n of [0,1,11])assert.equal(evaluate(rows.slice(0,n)).reason,'insufficient-maps')
  const repeated=evaluate([...rows,rows[0]])
  assert.equal(repeated.reason,'duplicate-pair')
  assert.equal(repeated.promote,false)
  const tagged=rows.map(r=>({...r,seat:0}))
  assert.equal(evaluate([...tagged,{...tagged[0],candidate:result()}]).reason,'duplicate-pair')
  const lucky=panel(i=>({candidate:result({win:i===0,score:i===0?1:0})}))
  assert.equal(evaluate(lucky).promote,false)
})

test('Seat rotations on a single board form one bootstrap cluster, with paired per-seat rates',()=>{
  const boards=panel(()=>({}),16)
  const seats=boards.flatMap(b=>[0,1,2,3].map(seat=>({...b,seat,
    candidate:result({win:b.seed<2,score:b.seed<2?1:0})})))
  const g=evaluate(seats)
  assert.equal(g.games,64)
  assert.equal(g.maps,16)
  assert.equal(g.delta,.125)
  assert.equal(g.winMaps,2)
  assert.equal(g.deltaCI[0],0)
  assert.equal(g.promote,false)
  const swap=boards.flatMap(b=>[0,1].map(seat=>({...b,seat,
    base:result({win:seat===0}),candidate:result({win:seat===1})})))
  assert.deepEqual(evaluate(swap).deltaCI,[0,0])
})

test('Timeout and attack guards override a strong result and account for shorter games',()=>{
  const rows=panel(()=>({candidate:result({win:true,turns:10,attacks:20})}))
  assert.ok(evaluate(rows).promote)
  rows[0].candidate=result({timeout:true})
  assert.equal(evaluate(rows).reason,'more-timeouts')
  const slower=panel(()=>({candidate:result({win:true,attacks:38})}))
  const gate=evaluate(slower)
  assert.equal(gate.reason,'slower-attacks')
  assert.equal(gate.promote,false)
  assert.equal(gate.candidate.attacksPerTurn,1.9)
  assert.throws(()=>evaluate([{...rows[0],candidate:result({score:NaN})}]))
})

test('Only consecutive unpromoted stages trigger a stop, with explicit plateau and oscillation diagnoses',()=>{
  const tie=evaluate(panel(()=>({})))
  const win=evaluate(panel(()=>({candidate:result({win:true})})))
  const up=evaluate(panel(i=>({candidate:result({score:i<2?.3:0})})))
  const down=evaluate(panel(i=>({candidate:result({score:i<2?-.3:0})})))
  assert.equal(stagnation([]).stop,false)
  assert.equal(stagnation([tie,tie,tie,tie]).stop,false)
  assert.equal(stagnation([tie,tie,tie,tie,tie]).reason,'plateau')
  assert.equal(stagnation([down,down],2).reason,'regressing')
  assert.equal(stagnation([up,down,up,down,up]).reason,'oscillating')
  assert.equal(stagnation([up,down,up,down,up]).stop,true)
  assert.equal(stagnation([up,down,up,win,down,up]).stale,2)
  assert.equal(stagnation([win,win,win,win,win,win]).stop,false)
  assert.throws(()=>stagnation([],0))
})
