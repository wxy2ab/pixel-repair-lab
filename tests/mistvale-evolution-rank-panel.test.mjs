import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {compact,draw} from '../scripts/mistvale-evolution-rank-panel.mjs'
import {first} from '../scripts/mistvale-evolution-rank-arena.mjs'
import {gate} from '../scripts/mistvale-evolution-rank-policy.mjs'
import {idOf} from '../scripts/mistvale-evolution-campaign-variants.mjs'

// Fixed synthetic identities and public menus. No preparation, study,
// archives, board construction or game workers are used by these tests.
const programs=[
  {base:'base'}, {base:'shared'}, {base:'shared',axis:'flank'},
  {base:'flank',strike:'pursuit'}, {base:'base','line.axis':'bastion'}
]
const moves=programs.map((program,score)=>({program,score}))

test('Uniform draw is invariant to host rank, metadata, program key order and the candidate order',()=>{
  const snapshot=structuredClone(moves)
  const reversed=moves.toReversed().map(({program,score})=>({
    program:Object.fromEntries(Object.entries(program).reverse()),score:-score,
    get win(){throw Error('Outcome leakage')},get events(){throw Error('Future events')}
  }))
  const counts=moves.map(()=>0)
  for(let k=0;k<2000;k++){
    const origin='synthetic-origin-'+k
    const i=draw(moves,origin),j=draw(reversed,origin)
    assert.equal(i,draw(moves,origin))
    assert.equal(idOf(moves[i].program),idOf(reversed[j].program))
    counts[i]++
  }
  // Fixed origins make this coarse check reproducible. In particular the
  // host's first choice remains eligible and every program can be drawn.
  assert.ok(counts.every(n=>n>300&&n<500),JSON.stringify(counts))
  assert.deepEqual(moves,snapshot)
  assert.equal(draw([moves[3]],'only'),0)
  assert.throws(()=>draw([],'empty'))
  assert.throws(()=>draw([...moves,{program:{axis:'flank',base:'shared'}}],'duplicate'))
})

test('A digest in the incomplete high residue range is discarded before taking a remainder',()=>{
  const n=16416,origin='overflow-157146'
  const word=k=>createHash('sha256')
    .update(JSON.stringify(['mistvale/random-rank/first-wide-generation/v1',origin,k]))
    .digest().readUInt32BE()
  const limit=2**32-2**32%n
  assert.ok(word(0)>=limit&&word(1)<limit)
  assert.notEqual(word(0)%n,word(1)%n)
  // Padded synthetic IDs give the same lexical and numeric ordering.
  const many=Array.from({length:n},(_,i)=>({program:{base:String(i).padStart(5,'0')}}))
  assert.equal(draw(many,origin),word(1)%n)
})

test('Compaction removes the voting history without dropping paired outcome or cost fields',()=>{
  const game={i:1,stage:7,seat:0,stream:0,combat:123,hash:'trajectory',link:'job',
    win:false,timeout:true,rounds:17,losses:5,actions:130,edits:4,program:programs[2]}
  const record={...game,events:[{choice:1}]}
  assert.deepEqual(compact(record),game)
  assert.deepEqual(record.events,[{choice:1}])
})

function menu(turn,ready,city=1){
  const x={turn,city,foes:0,troops:7,sides:2}
  return {kind:'edit-axis',plans:[{name:'keep',x},...[1,3].map(span=>({
    name:'redirect',x:{...x,ready,span,near:12,visible:0,guarded:0,region:3,focus:1}
  }))],choice:0,round:turn,offset:turn*13}
}
const policy={split:{},classifier:{version:1,trees:{}}}

test('A common terminal prefix with no changed decision returns -1, including a declined proposal',()=>{
  assert.equal(first([],()=>assert.fail('No menu to score')),-1)
  const held=[menu(1,1),menu(2,1),menu(3,1)]
  assert.equal(first(held,gate(policy)),-1)
  const events=[],rejected=held.map(m=>menu(m.round,4,0))
  assert.equal(first(rejected,gate(policy,events)),-1)
  assert.equal(events.length,1)
  assert.equal(events[0].accepted,false)
  assert.ok(events[0].proposed>0)
  assert.equal(events[0].choice,0)
})

test('First divergence uses the menu index and stops before any counterfactual suffix',()=>{
  const menus=[menu(1,1),menu(2,1),menu(3,4)]
  const original=structuredClone(menus)
  const later={get plans(){throw Error('Unreachable future menu')}}
  assert.equal(first([menus[2],later],gate(policy)),0)
  const seen=[],decide=gate(policy)
  const at=first([...menus,later],(kind,plans,natural)=>{
    assert.equal(natural,0)
    seen.push(plans[0].x.turn)
    return decide(kind,plans,natural)
  })
  assert.equal(at,2)
  assert.deepEqual(seen,[1,2,3])
  assert.deepEqual(menus,original)
})
