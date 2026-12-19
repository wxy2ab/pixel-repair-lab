import test from 'node:test'
import assert from 'node:assert/strict'
import {pair,provision,liveEdges} from '../scripts/mistvale-evolution-inlet-ground-relay-policy.mjs'

const edge=(id,x,path=[])=>({id,cell:x+'/0',p:{cost:1,path:path.map(n=>({x:n,y:0}))},kill:0,taken:0,loss:0,dealt:10})
test('requires different actors, endpoints and one executable ordering',()=>{
  assert.equal(pair([edge(1,2),edge(1,3)]),undefined)
  assert.equal(pair([edge(1,2),edge(2,2)]),undefined)
  assert.equal(pair([edge(1,2,[3]),edge(2,3,[2])]),undefined)
  assert.equal(pair([edge(1,2),edge(2,3,[2])]).a.id,2)
})
test('a trade is not a refill, and a simulated purchase never spends live resources',()=>{
  const s={gold:[20],eco:{trade:1,stock:0},bag:{}}
  const P={v11Orders:{craft:(s,type)=>({op:s.eco.stock?'craft':'buy',type})},
    ecoAct(s,a){
      if(a.op==='buy'){s.gold[0]-=4;s.eco.stock++;return true}
      if(s.eco.blocked)return false
      s.bag[a.type]=1
      return true
    }}
  const original=structuredClone(s)
  assert.deepEqual(provision(P,s,'tailwind').map(t=>t.op),['buy','craft'])
  assert.deepEqual(s,original)
  s.eco.blocked=true
  assert.equal(provision(P,s,'tailwind'),undefined)
  s.bag.tailwind=1
  assert.deepEqual(provision(P,s,'tailwind'),[])
})
test('live proof rejects an unseen or blocked firing lane and validates distinct endpoints',()=>{
  const s={fog:true},t={x:4,y:0},friends=[1,2].map(id=>({id,x:0,y:0,hp:8,mp:3}))
  const P={mapOf:()=>({w:5,h:1,tiles:['.....']}),explored:()=>true,sight:()=>true,
    stats:()=>({reach:2,attacks:[{reach:2}]}),distance:(a,b)=>Math.abs(a.x-b.x),
    moves:(_,id)=>[{x:id+1,y:0,path:[{x:id+1,y:0}],cost:id+1}],
    forecast:()=>({}),exchangeOdds:()=>({dealt:10,kill:0,taken:0,loss:0})}
  const choose=()=>pair(liveEdges(P,s,{s,friends},t))
  assert.ok(choose())
  P.explored=(_,p)=>p.x!==3
  assert.equal(choose(),undefined)
  P.explored=()=>true
  P.sight=()=>false
  assert.equal(choose(),undefined)
})
