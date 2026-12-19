import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,blocked,restrict,controller,verifyPair,describe} from '../scripts/mistvale-evolution-supply-hold.mjs'

const recruit={kind:'recruit',type:'archer'},hero={kind:'hireHero',hero:'a'}
const move={kind:'move',id:2},attack={kind:'attack',id:2}
const original=recruit,point={round:5,original,context:{gold:10},
  picks:[{mode:'hero',action:hero,bill:{gold:6},reserve:4}]}

test('sample uses first eligible menu position even if another position won',()=>{
  const row={round:5,returned:5,id:'a',arm:0,win:false}
  assert.deepEqual(choose([{...row,arm:1,win:true},row,{...row,id:'b',returned:6},
    {...row,id:'c',returned:null}]),[row])
})
test('one category veto preserves unrelated spend types and restores the menu on errors',()=>{
  const engine={recruitTypes:()=>['archer'],heroOffers:()=>[hero],economy:{quote:(_s,a)=>a.type}}
  const build={kind:'economy',op:'build',type:'hall'},upgrade={...build,op:'upgrade'}
  assert.ok(blocked(recruit,{...recruit,type:'mage'}))
  assert.ok(blocked(hero,{...hero,hero:'b'}))
  assert.ok(!blocked(upgrade,build))
  assert.throws(()=>restrict(engine,upgrade,()=>{
    assert.equal(engine.economy.quote(null,upgrade),null)
    assert.equal(engine.economy.quote(null,build),'hall')
    throw Error('abort')
  }),/abort/)
  assert.equal(engine.economy.quote(null,upgrade),'hall')
  restrict(engine,hero,()=>{
    assert.deepEqual(engine.heroOffers(),[])
    assert.deepEqual(engine.recruitTypes(),['archer'])
  })
  assert.deepEqual(engine.heroOffers(),[hero])
})
test('only replan on a forbidden purchase and keep real movement, attacks, and next-turn recruitment',()=>{
  const M={recruitTypes:()=>['archer']},events=[]
  const live={round:5,gold:[10]}
  const plans=[[move,recruit],[move,recruit],[attack,move],[recruit]]
  let joins=0
  const fallback=()=>{
    const i=joins++
    if(i===2)assert.deepEqual(M.recruitTypes(),[])
    else assert.deepEqual(M.recruitTypes(),['archer'])
    return {next(){
      assert.equal(M.recruitTypes().length,i===2?0:1)
      return plans[i].shift()
    }}
  }
  const make=controller(M,{notify:t=>events.push(t),fallback},point,0,1)
  const current=make(live)
  assert.deepEqual(Array.from({length:5},()=>current.next(live)),[move,hero,move,attack,move])
  assert.deepEqual(events.map(t=>[t.stage,t.action]),[['supply-hero',hero],['supply-hold',attack]])
  assert.deepEqual(make({...live,round:6}).next(),recruit)
})
test('pair validation enforces identical prefixes and detects reintroduced recruitment',()=>{
  const task={seat:2,round:5,offset:1,refusal:3}
  const trace=[[1,5,attack],[2,5,hero],[2,5,move],[2,5,recruit],[2,5,move],[2,6,recruit]]
  const once={trace,events:[{offset:1,action:hero}]}
  const data=structuredClone(once)
  data.trace[3][2]=attack
  data.events.push({round:5,opening:false,stage:'supply-hold',offset:3,action:attack,before:recruit})
  const state={once,task,point}
  verifyPair(state,data)
  assert.equal(describe(data.trace,task,original).returned,6)
  data.trace[4][2]={...recruit,type:'mage'}
  assert.throws(()=>verifyPair(state,data))
  data.trace[4][2]=move
  data.trace[0][2]=move
  assert.throws(()=>verifyPair(state,data))
})
test('trade-reversal counts only consecutive opposite actions on the same item and amount',()=>{
  const buy={kind:'economy',op:'buy',type:'gem',amount:1}
  const sell={...buy,op:'sell'}
  const log=[hero,sell,buy,sell,{...buy,type:'metal'},move,buy].map(a=>[0,5,a])
  const row=describe(log,{round:5,offset:0,refusal:1,seat:0},recruit)
  assert.deepEqual([row.trades,row.reversed,row.moves,row.returned],[5,2,1,null])
})
