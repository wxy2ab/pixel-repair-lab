import test from 'node:test'
import assert from 'node:assert/strict'
import {rank,fixed,update,permutations,priorBest,arms} from '../scripts/mistvale-evolution-bastion-order-policy.mjs'
import {independent,predict,attempts,score} from '../scripts/mistvale-evolution-bastion-order.mjs'

const scene={players:3,fog:true,limited:false,timeout:false,rounds:21,losses:11,ownActions:230,
  attacks:18,buys:14,wind:0,cut:5,contact:null,pressure:.5,gap:.3,seen:1,healthy:7,count:10,salvo:false}
function example(terrain,successes=[],x=scene){
  const result=(k,win=false)=>({hash:terrain+k,actions:20,win,timeout:false})
  return {terrain,score:result('staged'),scene:x,results:Object.fromEntries(arms.map(k=>[k,{score:result(k,successes.includes(k))}]))}
}
const priors={1:priorBest([],1),2:priorBest([],2)}
test('the first failed seat cannot read any alternative, map, seat, winner or cost of a retry',()=>{
  const denied=()=>assert.fail('Unrevealed information accessed')
  const current={scene:new Proxy(scene,{get(obj,key){return Object.hasOwn(obj,key)?obj[key]:denied()}}),
    get results(){return denied()},get score(){return denied()},get index(){return denied()},get seat(){return denied()}}
  const model=update([],[example('A',['counter']),example('B',['muster'])])
  const frozen=structuredClone(model)
  const choice=predict(model,priors,current)
  assert.deepEqual(choice,predict(model,priors,{scene}))
  assert.deepEqual(frozen,model)
  assert.deepEqual(predict(model,priors,{scene:null}).order,[])
})
test('multiple failed seats on a terrain share its weight and never dominate by seat count',()=>{
  const rows=[example('A',['muster']),example('B',['counter']),example('C',['counter'])]
  const light=update([],rows),dense=update([],[...rows,rows[0],rows[0],rows[0]])
  assert.equal(dense.reduce((z,t)=>z+t.weight,0),3)
  assert.equal(rank(light,scene).order[0],'counter')
  assert.deepEqual(rank(dense,scene).order,rank(light,scene).order)
  const winner={...example('D'),scene:null,score:{win:true}}
  assert.deepEqual(update(light,[winner]),light)
})
test('later slots condition only on historical failures of earlier arms',()=>{
  const model=update([],[
    example('A',['muster','counter']),example('B',['muster','counter']),
    example('C',['muster']),example('D',['weak'])])
  const pick=rank(model,scene)
  assert.deepEqual(pick.order.slice(0,2),['muster','weak'])
  assert.equal(pick.details[1].find(t=>t.arm==='counter').gained,0)
  assert.equal(pick.details[1].find(t=>t.arm==='weak').gained,1)
  assert.equal(permutations().length,120)
})
test('no opportunity skips only proven duplicates, two-player aliases never consume a second try',()=>{
  const duel={...scene,players:2}
  assert.deepEqual(fixed(duel,['flank','weak','pressure','counter','muster']),['pressure','counter','muster'])
  assert.deepEqual(rank([],{...duel,cut:null}).order,['pressure'])
  assert.deepEqual(rank([],{...scene,cut:null}).order,['pressure','flank'])
  const t=example('A',[],duel)
  assert.throws(()=>attempts(t,['weak'],1))
  assert.throws(()=>attempts(t,['pressure','pressure'],2))
})
test('match budget charges equal-hash games and stops at first win',()=>{
  const t=example('A',['flank','muster'])
  t.results.pressure.score.hash=t.score.hash
  const a=attempts(t,arms,2)
  assert.deepEqual(a.used,['staged','pressure','flank'])
  assert.equal(a.actions,60)
  assert.equal(a.repeated,1)
  const original={...t,score:{...t.score,win:true},scene:null}
  assert.equal(score(original,predict([],priors,original)).b[2].learned.actions,20)
})
test('a new map name does not hide reused terrain, a repeated seat or a reused map index',()=>{
  const old=[{i:1,seat:0,terrain:'old'}],a={i:2,seat:0,terrain:'new'}
  independent(old,[a,{...a,seat:1}])
  assert.throws(()=>independent(old,[{...a,terrain:'old'}]))
  assert.throws(()=>independent(old,[{...a,i:1}]))
  assert.throws(()=>independent(old,[a,a]))
  assert.throws(()=>independent(old,[a,{...a,terrain:'other',seat:1}]))
})
test('strong fixed comparison evaluates all orderings on already completed history only',()=>{
  const rows=[example('a',['counter']),example('b',['counter','weak']),example('c',['flank'])]
  assert.equal(priorBest(rows,1).order[0],'counter')
  assert.equal(priorBest(rows,2).wins,3)
  assert.equal(priorBest(rows,1).wins,2)
  assert.throws(()=>rank([],{...scene,cut:13}))
  assert.throws(()=>rank([],{...scene,players:5}))
})
