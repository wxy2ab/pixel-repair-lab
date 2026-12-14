import test from 'node:test'
import assert from 'node:assert/strict'
import {search} from '../scripts/mistvale-search-teacher.mjs'
import {makeLesson} from '../scripts/mistvale-search-maps.mjs'

for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const key=p=>[p.u.id,p.a.x,p.a.y,p.v.id,p.i].join('/')
function legalAttacks(s){
  const actions=new Map()
  for(const u of s.units.filter(v=>!v.side&&!v.acted)){
    for(const a of [u,...M.moves(s,u.id)]){
      const copy=structuredClone(s)
      if(a!==u)assert.ok(M.act(copy,{kind:'move',id:u.id,x:a.x,y:a.y,z:a.z}))
      for(const v of s.units.filter(v=>v.side)){
        for(const i of M.stats(u).attacks.keys()){
          const odds=M.preview(copy,u.id,v.id,i)
          if(odds)actions.set(key({a,u,v,i}),odds)
        }
      }
    }
  }
  return actions
}

test('one last action enumerates all normal strikes and exactly maximizes commander kill probability',()=>{
  for(const seed of [0,5,6,7]){
    const {s}=makeLesson(M,seed),legal=legalAttacks(s)
    const before=structuredClone(s)
    const {method,nodes,ranked}=search(M,s)
    assert.equal(method,'exact-finish')
    assert.equal(nodes,legal.size)
    assert.equal(ranked.length,legal.size)
    let best=0
    for(const p of ranked){
      const odds=legal.get(key(p))
      assert.deepEqual(p.odds,odds)
      const hit=p.v.type==='leader'?M.exchangeOdds(p.a,p.v,odds).kill:0
      assert.equal(p.score,200*hit-100)
      best=Math.max(best,hit)
      legal.delete(key(p))
    }
    assert.equal(legal.size,0)
    assert.equal(ranked[0].score,200*best-100)
    assert.deepEqual(s,before)
  }
})

test('a crowded bridge expands one allied continuation per ply and up to two replies per root',()=>{
  const {s}=makeLesson(M,9),before=structuredClone(s),legal=legalAttacks(s)
  const calls=[0,0,0],ready=s.units.filter(u=>!u.side&&!u.acted).length
  const logged={...M,forecast(state,...args){
    const continuation=state.units.length<s.units.length||state.units.some(u=>!u.side&&u.acted)
    calls[state.side?2:continuation?1:0]++
    return M.forecast(state,...args)
  }}
  const {ranked,method,nodes}=search(logged,s)
  assert.equal(method,'beam-response')
  assert.ok(ranked.length>50)
  assert.equal(ranked.length,legal.size)
  assert.equal(calls[0],ranked.length)
  assert.ok(calls[1]>0&&calls[1]<=(ready-1)*ranked.length)
  assert.ok(calls[2]>0&&calls[2]<=2*ranked.length)
  assert.equal(nodes,calls.reduce((n,v)=>n+v,0))
  for(const [i,p] of ranked.entries()){
    assert.ok(Number.isFinite(p.score)&&Math.abs(p.score)<=100.000001)
    if(i)assert.ok(p.score<=ranked[i-1].score)
    assert.deepEqual(p.odds,legal.get(key(p)))
    legal.delete(key(p))
  }
  assert.equal(legal.size,0)
  // The shot with the best immediate trade exposes the army to a worse reply.
  const quick=p=>p.risk.dealt+18*p.risk.kill-.8*p.risk.taken-26*p.risk.loss+
    p.terrain*.21+(p.v.type==='leader'?p.risk.kill*120:0)
  const greedy=[...ranked].sort((a,b)=>quick(b)-quick(a))[0]
  assert.ok(quick(greedy)>quick(ranked[0]))
  assert.ok(greedy.score<ranked[0].score)
  assert.deepEqual(s,before)
})

test('search never reads a seed or a future roll and issues no actual strikes',()=>{
  for(const seed of [1,5,9,21]){
    const {s}=makeLesson(M,seed)
    const result=search(M,s)
    for(const k of ['seed','rng'])Object.defineProperty(s,k,{get(){throw Error('read '+k)}})
    const verify={...M,act(copy,order){
      assert.notEqual(copy,s)
      assert.equal(order.kind,'end')
      return M.act(copy,order)
    }}
    assert.deepEqual(search(verify,s),result)
  }
})

