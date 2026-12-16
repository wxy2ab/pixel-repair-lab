import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v137-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {play} from '../scripts/relay-mistvale-v137.mjs'
import {panel,json} from '../scripts/mistvale-v137-panels.mjs'
await import('../games/mistvale/v137-relay-weights.js')
await import('../games/mistvale/v137-relay.js')

function board(t){
  const g=createFFA({seed:135,size:3,races:[0,4],fog:'all',limit:56,townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  return g
}
test('Relay chooses once on each shared prefix and never restarts an early program',t=>{
  const g=board(t)
  for(const fixed of ['advance','supply','pressure','reserveCorps']){
    const decisions=[],memory={}
    const model={...M.v137bModel,memory,fixed,decision:v=>decisions.push(v)}
    for(let round=6;round<=40;round++){
      const s=g.view()
      s.round=round
      const turn=M.v137bTurn(s,model)
      const expected=fixed==='advance'?round>=12&&round<32?'advance':'base':
        round<16||round>=(fixed==='pressure'?40:36)?'base':round<21?'reserveCorps':fixed
      assert.equal(turn.plan.name,expected)
      assert.equal(M.v137bTurn(s,model).plan.name,expected)
      assert.equal(turn.next({...s,round:round+1}),null)
      assert.ok(memory.history.length<=6)
    }
    assert.deepEqual(decisions.map(x=>x.round),fixed==='advance'?[12]:[12,21])
  }
})
test('A missing ranged unit is replaced legally, only once and at its normal price',t=>{
  const g=board(t),{s}=g
  s.round=21
  s.gold[0]=120
  const i=M.economy.plotIndex(s,'hall')
  assert.ok(i>=0)
  s.eco.sites[i]={side:0,type:'hall',level:4,branch:1}
  s.units=s.units.filter(u=>u.side||M.stats(u).reach<3)
  const log=[],model={...M.v137bModel,memory:{},fixed:'supply',track:k=>log.push(k)}
  const turn=M.v137bTurn(g.view(),model)
  const a=turn.next(g.view())
  assert.equal(a.kind,'recruit')
  assert.ok(M.recruitTypes(s).includes(a.type))
  const rank=M.stats(M.twilightUnit(s,{type:a.type,side:0}))
  assert.ok(rank.reach>=3)
  assert.ok(g.act(a))
  assert.equal(s.gold[0],120-rank.cost)
  turn.next(g.view())
  assert.equal(log.filter(x=>x.endsWith('restore/recruit')).length,1)
})
test('The final policy ignores critic derivatives and matches recorded decisions',()=>{
  const data=panel('relay/final')
  assert.deepEqual(M.v137bModel.weights,json('relay/fit').model)
  const seen=new Set()
  for(const {choices} of data)for(const {round,x,choice} of choices){
    seen.add(round)
    const modified=x.slice()
    for(const n of [2,3,13,14])modified[x.length-n]=1e6
    assert.equal(M.v137bPick(modified,M.v137bWeights,round),choice)
  }
  assert.deepEqual([...seen].sort(),[12,21])
})
test('Native Relay and accelerated tournament agree on unseen full-fog play',()=>{
  const games=panel('relay/final').filter(t=>t.i>=24&&t.choices.length)
  const g=games.find(t=>t.choices.some(c=>c.choice!=='reserveCorps'))??games[0]
  const {config,i,seat}=g
  const t=play({config,i,seat},'final')
  assert.equal(t.actionsSHA256,g.actionsSHA256)
  assert.deepEqual(t.choices,g.choices)
  assert.deepEqual(t.result,g.result)
})
