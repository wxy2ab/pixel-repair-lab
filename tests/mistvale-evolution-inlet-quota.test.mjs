import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,fixed} from '../scripts/mistvale-evolution-inlet-quota-policy.mjs'
import {dispatch} from '../scripts/mistvale-evolution-inlet-quota-dispatch.mjs'
import {evaluate,stats,train,tryOrder,arms} from '../scripts/mistvale-evolution-inlet-quota-learn.mjs'
import {validate} from '../scripts/mistvale-evolution-inlet-quota-study.mjs'
import {analyze} from '../scripts/mistvale-evolution-inlet-quota-review.mjs'

const eq=assert.deepEqual
const c={n:2,slots:2,first:0,goal:'eliminate'},model={margin:[.15,-.1]}
const y=(winner,actions=100,rounds=20,losses=30)=>({
  winner,win:winner===1,actions,rounds,losses,timeout:false,hash:'0'.repeat(64)
})
function sample(i=0){
  return {i,c,seat:1,terrain:'map'+i,prior:'guild',results:{
    guild:y(0),caravan:y(1),line:y(0),foundry:y(0),base:y(0)
  }}
}
test('first seat may return to the original controller, later seats have a separate market gate',()=>{
  eq(choose(model,c,'guild'),'caravan')
  eq(choose(model,{...c,first:1},'guild'),'guild')
  eq(choose({margin:[0,.5]},{...c,first:1},'guild'),'base')
  for(const change of [{slots:0},{slots:1},{slots:5},{goal:'leaders'},{first:2}])
    eq(fixed({...c,...change},'line'),'line')
  eq(choose({margin:[Infinity]},c,'line'),'line')
})
test('eight distinct maps required, strong paired losses disable a previously enabled switch',()=>{
  const history=Array.from({length:8},(_,i)=>sample(i))
  eq(choose(train(history).live,c,'guild'),'caravan')
  eq(choose(train([...history.slice(1),...history.slice(1)]).live,c,'guild'),'guild')
  for(let i=8;i<20;i++){
    const row=sample(i)
    row.results.guild=y(1)
    row.results.caravan=y(0)
    history.push(row)
  }
  eq(choose(train(history).live,c,'guild'),'guild')
})
test('cost at the exact boundary is valid, overrun yields no terminal or second trial',()=>{
  const b=y(0)
  eq(tryOrder(b,['a','b'],(k,left)=>({paid:left})),{paid:200,partial:'a',tried:[],hit:null})
  const z=tryOrder(b,['a','b','c'],()=>({paid:100,y:y(1)}))
  eq([z.paid,z.tried,z.hit],[100,['a'],'a'])
  const both=tryOrder(b,['a','b','c'],k=>({paid:100,y:y(+(k==='b'))}))
  eq([both.paid,both.tried,both.hit],[200,['a','b'],'b'])
  assert.throws(()=>tryOrder(b,['a'],()=>({paid:200,y:y(1,201)})))
  assert.throws(()=>tryOrder(b,['a'],()=>({paid:1})))
})
test('switching a win for faster victory with higher losses is not a strict improvement',()=>{
  const b=y(1)
  const r=tryOrder(b,['fast','safe'],k=>({paid:100,y:k==='fast'?y(1,100,9,31):y(1,100,20,29)}))
  eq([r.hit,r.tried],['safe',['fast','safe']])
})
test('a current terminal cannot select the live action or reorder its own search',()=>{
  const x=sample(),m=train(Array.from({length:12},(_,i)=>sample(i+1))),a=evaluate(m,structuredClone(x))
  x.results.caravan=y(0,300)
  x.results.base=y(1,50)
  const b=evaluate(m,x)
  eq(a.routes,b.routes)
  for(const k of Object.keys(a.search)){
    eq(a.search[k].order,b.search[k].order)
    eq([...b.search[k].order,x.prior].sort(),[...arms].sort())
    assert.ok(a.search[k].paid<=200&&b.search[k].paid<=200)
  }
  eq(stats([a,b]).live.live.wins,1)
})
test('no action on unrecognized view, and opening is selected once per game',()=>{
  const calls=[],actor=(group,k)=>()=>()=>k
  const init=group=>dispatch({observe:v=>v.c,pick:()=> 'guild',actor},model,{},group)({}, {},()=> 'base',e=>calls.push(e))
  const play=init('eliminate/limited/2')
  eq([play({c}),play({c:{...c,first:1}}),calls.length],['caravan','caravan',1])
  eq(init('eliminate/open/2')({c}),'base')
  eq(init('eliminate/limited/2')({}),'base')
})
test('missing seats, duplicate maps and absent alternatives cannot enter training',()=>{
  const a=sample(),b=structuredClone(a)
  b.seat=0;b.c.first=1
  for(const result of Object.values(b.results))result.win=result.winner===0
  const seen=new Set()
  validate([a,b],seen)
  assert.throws(()=>validate([a,b],seen))
  assert.throws(()=>validate([b],new Set()))
  delete b.results.caravan
  assert.throws(()=>validate([a,b],new Set()))
})
test('the fallback uses only pages through b-2, and never relabels an earlier action',()=>{
  const make=j=>{
    const row=evaluate(train([]),sample(j))
    row.search.guided={paid:100,hit:'caravan'}
    row.search.fixed={paid:200,hit:null}
    return {tag:'sample',rows:[row]}
  }
  const first=analyze([make(0),make(1)])
  const next=analyze([make(0),make(1),make(2)])
  eq(next.decisions.slice(0,2),first.decisions)
  eq(next.decisions.map(t=>t.choice),['fixed','fixed','guided'])
  eq(next.measurements.sample.all.adaptive.hits,1)
})
