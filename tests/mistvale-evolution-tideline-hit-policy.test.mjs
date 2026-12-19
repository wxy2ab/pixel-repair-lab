import {test} from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-free-for-all.mjs'
import {methods,salvos} from '../scripts/mistvale-evolution-tideline-hit-policy.mjs'

function board(){
  const u={id:2,hp:12,x:0,y:0,mp:1},target={id:3,hp:26,x:2,y:0,mp:1,side:1}
  const s={units:[u,target],bag:{}}
  for(const k of ['seed','rng'])Object.defineProperty(s,k,{get(){throw Error(k)}})
  const r={attacks:[{reach:2}],reach:2,hp:32},c={line:[u],range:new Map([[u,r]])}
  const P={
    stats:()=>r,exchangeOdds:M.exchangeOdds,distance:(a,b)=>Math.abs(a.x-b.x),
    moves:()=>[{x:1,y:0}],preview:()=>true,inReach:()=>true,
    forecast(v,a,b){
      assert.equal(v.units[0],a)
      assert.equal(v.units[1],b)
      return {attacker:{strikes:1,chance:100,damage:a.x?25:9},
        defender:a.x?{strikes:1,chance:100,damage:12}:null}
    }
  }
  const run=name=>salvos(P,s,c,target,s,methods.find(x=>x.name===name))
  return {s,u,P,run}
}
test('range protection values the shooter and forecast uses its projected tile',()=>{
  const {s,run}=board(),before=JSON.stringify(s)
  assert.equal(run('pincer').p.x,1)
  assert.equal(run('range').p.x,0)
  assert.equal(JSON.stringify(s),before)
})
test('a stocked horn enables a surviving shooter to finish from safety',()=>{
  const {s,run}=board()
  s.units[1].hp=18
  assert.equal(run('stock').p.x,1)
  s.bag.skyhorn=1
  const hit=run('stock')
  assert.equal(hit.p.x,0)
  assert.equal(hit.f.kill,1)
  assert.equal(hit.f.loss,0)
  assert.equal(s.bag.skyhorn,1)
})
test('unavailable units, obscured rays and invalid attacks cannot be selected',()=>{
  const {u,P,run}=board()
  u.acted=true
  assert.equal(run('bank'),undefined)
  u.acted=false
  P.inReach=()=>false
  assert.equal(run('bank'),undefined)
  P.inReach=()=>true
  P.preview=()=>false
  u.mp=0
  assert.equal(run('bank'),undefined)
})
