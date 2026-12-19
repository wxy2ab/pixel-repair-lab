import test from 'node:test'
import assert from 'node:assert/strict'
import {capacity,plan,coordinate} from '../scripts/mistvale-evolution-detach-hard-planner.mjs'

const edge=(id,x)=>({u:{id},from:{x,y:8,z:0}})
test('Find an augmenting path and count dual weapons only once',()=>{
  assert.equal(capacity([]),0)
  const choices=[edge('A',0),edge('B',1),edge('A',1),edge('B',2),edge('C',0)]
  assert.equal(capacity([...choices,...choices]),3)
  assert.equal(capacity([...choices,edge('D',1)]),3)
  assert.equal(capacity([edge(0,0),edge(1,0),edge(0,1)]),2)
})

// A scout vacates a narrow pass. One candidate leaves the pass and the
// firing square free, the other occupies the only destination of a gunner.
function fixture(shift,sign){
  const unit=(id,x,mp,role)=>({id,x:shift+sign*x,y:8,z:0,mp,hp:90,side:0,role})
  const scout=unit('s',2,1,'scout'),gunner=unit('g',3,2,'gunner')
  const lord={...unit('t',0,0,'target'),side:1}
  const s={units:[gunner,scout,lord],config:{},side:0}
  const distance=(p,q)=>Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y))
  const M={
    distance,stats:u=>({reach:1,attacks:[{reach:1}]}),inReach:(s,u,t,r)=>distance(u,t)<=r,
    expected:t=>t.damage,
    forecast:()=>({attacker:{damage:12},defender:{damage:2}}),
    preview:()=>({attacker:{damage:12},defender:{damage:2}}),
    moves(s,id){
      const u=s.units.find(x=>x.id===id)
      const a={x:shift+sign,y:8,z:0,cost:u.mp,path:[1]}
      if(u.role==='gunner'){
        if(s.units.some(t=>t.x===shift+2*sign||distance(t,a)===0))return []
        return [a]
      }
      return [a,{...a,y:9}]
    }
  }
  return {M,s,lord}
}
test('A projected move opens a previously unavailable attack, also on mirrored and translated boards',()=>{
  for(const [shift,sign] of [[8,-1],[71,1]]){
    const {M,s,lord}=fixture(shift,sign)
    const snapshot=structuredClone(s)
    const result=plan(M,s,s,lord)
    assert.equal(result.slots,1)
    assert.equal(result.total,2)
    assert.equal(result.choice.from.y,9)
    assert.deepEqual(result.scores.map(t=>t.total),[2,1])
    assert.deepEqual(s,snapshot)
  }
})
test('Only a refill following a visible leader removal activates slot planning',()=>{
  const {M,s,lord}=fixture(18,1)
  M.v4Visible=v=>v
  const dead={...lord,id:'old',type:'leader'}
  lord.type='leader'
  const actions=[{kind:'use',item:'tailwind'},{kind:'attack',target:dead.id},{kind:'use',item:'tailwind'}]
  const prior=()=>({next:()=>actions.shift()??{kind:'end'}})
  const flow=coordinate(M,prior,a=>a)
  const before={...s,units:[...s.units,dead]}
  const first=flow(before)
  assert.equal(first.next().kind,'use')
  assert.equal(first.next().kind,'attack')
  const next=flow(s)
  assert.equal(next.next().kind,'use')
  const approach=next.next()
  assert.equal(approach.kind,'move')
  assert.equal(approach.y,9)
  assert.equal(next.next().kind,'attack')
})
