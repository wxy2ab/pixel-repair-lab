import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gate,candidate,blocks,summary} from '../scripts/mistvale-evolution-circuit-duel-capital.mjs'
import {causal} from '../scripts/mistvale-evolution-circuit-duel-capital-check.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const plan=(type,sides=2)=>({name:type,x:{sides},plan:{actions:[{kind:'economy',op:'capital',type}]}})
const capital='edit-capital',plans=[plan('citadel'),plan('haven')],other=[plan('guild'),plan('citadel')]
test('The first nonzero public choice locks the controller once for an entire duel',()=>{
  let consulted=0
  const decide=gate((kind)=>{consulted++;return kind==='ignored'?0:1})
  assert.equal(decide('ignored',plans),0)
  assert.equal(decide(capital,plans),0)
  assert.equal(decide('edit-strike',plans),0)
  assert.equal(consulted,2)
  const later=gate(()=>1)
  assert.equal(later('edit-strike',plans),1)
  assert.equal(later(capital,plans),1)
  assert.equal(later('edit-strike',plans),1)
})
test('Narrow guard knows exact public building direction and leaves other seats unchanged',()=>{
  assert.equal(blocks('keepCitadel',capital,plans,1),true)
  assert.equal(blocks('keepCitadel',capital,other,1),false)
  assert.equal(blocks('capital',capital,other,1),true)
  assert.equal(blocks('capital',capital,[plan('citadel',4),plan('haven',4)],1),false)
  assert.equal(blocks('capital',capital,plans,0),false)
  const malformed=[plan('x'),{x:{sides:2}}]
  assert.throws(()=>blocks('keepCitadel',capital,malformed,1))
})
function sample(seat=1){
  const base={win:true,result:{winner:seat},terrain:'same',combat:10,
    menus:[{offset:0,round:1,kind:'ignored',plans,choice:0},
      {offset:1,round:2,kind:capital,plans,choice:0},
      {offset:2,round:2,kind:capital,plans:other,choice:0}],
    trace:[[seat,1,{kind:'end'}],[seat,2,plans[0].plan.actions[0]],[seat,2,other[0].plan.actions[0]]]}
  const shared=structuredClone(base)
  shared.win=false
  shared.result.winner=1-seat
  shared.trace[1][2]=plans[1].plan.actions[0]
  shared.trace[2][2]=other[1].plan.actions[0]
  shared.menus[1].choice=shared.menus[2].choice=1
  for(const t of [base,shared])t.hash=traceHash(t.trace)
  const pick=candidate({base,shared,menu:shared.menus[1],players:2,seat,terrain:'same',i:3,index:10})
  return {data:{base,shared},pick,seat}
}
const decide=k=>k==='ignored'?0:1
test('The actual command, prefix, permanent fallback and both seat labels are checked',()=>{
  const a=sample()
  const r=causal(a.data,a.pick,a.seat,decide)
  assert.deepEqual([r.first,r.offset,r.diverged,r.kind,r.round],[1,1,1,capital,2])
  assert.equal(r.chosen.capital.arm,'base')
  const s=summary([a.pick,sample(0).pick]).all.capital
  assert.deepEqual([s.gained,s.lost,s.better,s.worse,s.maps],[2,0,1,0,1])
})
test('A hidden earlier divergence, delayed edit, or wrong later choice invalidates reuse',()=>{
  for(const corrupt of [t=>{t.shared.trace[0][1]++},
    t=>{t.shared.trace[1]=t.base.trace[1]},t=>{t.base.menus[2].choice=1},
    t=>{t.shared.combat++},t=>{t.shared.menus[0].round++}]){
    const a=sample()
    corrupt(a.data)
    for(const t of Object.values(a.data))t.hash=traceHash(t.trace)
    assert.throws(()=>causal(a.data,a.pick,a.seat,decide))
  }
})
test('The no-change path requires no extra sampled trajectory or future menu',()=>{
  const {data:{base},seat}=sample()
  const pick=candidate({seat,base,shared:base,menu:null})
  const r=causal({base},pick,seat,()=>0)
  assert.deepEqual([r.first,r.offset,r.diverged,r.chosen.capital.hash],[-1,null,null,base.hash])
})
