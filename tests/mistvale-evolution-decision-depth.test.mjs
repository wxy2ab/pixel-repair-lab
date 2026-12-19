import test from 'node:test'
import assert from 'node:assert/strict'
import {summarize} from '../scripts/mistvale-evolution-decision-depth.mjs'
import {rankNext} from '../scripts/mistvale-evolution-decision-depth-search.mjs'
import {walk} from '../scripts/mistvale-evolution-horizon-learn.mjs'
import {inputs,stopAt,fit} from '../scripts/mistvale-evolution-decision-invest.mjs'

test('a later upgrade can rescue one opening and spoil a different win, a missing offer is not an edit',()=>{
  const runs=(...series)=>({runs:series.map((win,i)=>({win:!!win,timeout:false,edits:Math.min(i,series[0]?2:3)}))})
  const stats=summarize([runs(0,1,1,0),runs(0,0,0,1),runs(1,0,1,1)])
  assert.deepEqual(stats.map(t=>[t.reached,t.wins,t.added,t.lost,t.vsBase]),
    [[3,1,0,0,0],[3,1,1,1,0],[3,2,1,0,1],[2,2,1,1,1]])
})

const order=['hire','growth','support'].map(arm=>({arm}))
const outcome=(win,actions=100)=>({win,actions})
test('the complement of the first program is useful even with lower standalone coverage',()=>{
  const history=Array.from({length:90},(_,j)=>({players:3,original:{actions:100},
    trials:{hire:outcome(j<60),growth:outcome(j<60),support:outcome(j>=60),
      'growth/1':outcome(false),'growth/2':outcome(false)}}))
  const before=structuredClone(history)
  const ranks=rankNext(history,order,3,1)
  assert.equal(ranks[0].arm,'hire')
  assert.equal(ranks[1].arm,'support')
  assert.ok(ranks[1].conditional>ranks[1].rate)
  assert.deepEqual(history,before)
  assert.deepEqual(rankNext([],order.slice(0,1),2,0).map(t=>t.arm),['hire'])
})

test('append never loses an earlier win at any budget, and a repeated prefix is charged in full',()=>{
  const next=rankNext([],order,4,order.length)
  assert.deepEqual(next.slice(0,order.length),order)
  assert.deepEqual(new Set(next.map(t=>t.arm)),new Set(['hire','growth','support','growth/1','growth/2']))
  const loss=outcome(false)
  const games={hire:loss,growth:loss,support:loss,'growth/1':loss,'growth/2':outcome(true)}
  assert.equal(walk(next,games,499).won,false)
  assert.deepEqual(walk(next,games,500),{won:true,spent:500,completed:5,cut:false})
  for(const arm of order.map(t=>t.arm)){
    const data={...games,[arm]:outcome(true)}
    for(const limit of [1,99,100,200,299,300,600]){
      const a=walk(order,data,limit),b=walk(next,data,limit)
      if(a.won)assert.deepEqual(a,b)
    }
  }
})

const x={players:3,city:1,fog:0,buildingGap:4,projectGap:3,actionsLeft:1,troopOptions:0,
  potion:0,potionReady:0,marketSupplyConflict:0,supplyGapGold:0,recruitGap:1,safeSaleGold:12,
  gold:13,income:8,stockValue:48,materialIncome:8,own:8,foes:16,powerLead:0,lordHealth:1,
  remaining:53,wood:9,stone:10,metal:3,gem:2,crystal:3}
const e={original:{kind:'economy',op:'build',type:'academy'},
  action:{kind:'economy',op:'upgrade',type:'market'},
  features:{cost:{wood:4,gem:2},pricePaid:12,gain:4,goldGain:4,payback:3,goldAfter:13,originalGoldAfter:13}}
test('the same three-turn payback can postpone a city objective and consume the last gem',()=>{
  const z=inputs(x,e)
  assert.ok(z.every(Number.isFinite))
  assert.notDeepEqual(z,inputs({...x,buildingGap:0},e))
  assert.notDeepEqual(z,inputs({...x,gem:3},e))
  const reject=z.map(()=>0)
  assert.equal(stopAt([reject],[{x,e},{get x(){throw Error('read a future investment')}}]),0)
})

test('backward continuation learns a useful second order even when a third reverses the win',()=>{
  const history=Array.from({length:20},()=>({players:3,offers:[{x,e},{x,e},{x,e}],
    runs:[false,false,true,false].map(win=>({win,timeout:false}))}))
  const policy=fit(history)
  assert.equal(stopAt(policy,history[0].offers),2)
  assert.equal(stopAt(policy,history[0].offers.slice(0,1)),1)
  assert.deepEqual(policy,fit(history))
})
