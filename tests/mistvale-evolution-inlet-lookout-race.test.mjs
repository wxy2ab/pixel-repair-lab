import assert from 'node:assert/strict'
import test from 'node:test'
import {race} from '../scripts/mistvale-evolution-inlet-lookout-race.mjs'
import {audit,choose} from '../scripts/mistvale-evolution-inlet-lookout-compare.mjs'
import {recorded} from '../scripts/mistvale-evolution-inlet-lookout-search.mjs'
const eq=assert.deepEqual
const model={keys:['x'],forest:{nx:1,bias:[.25],trees:[{splits:[[0,0]],values:[0,.45]}]}}
const order=[{k:'a',cost:1,p:.4},{k:'b',cost:1,p:.3}]
const base={actions:10,win:false,rounds:30}
const spec={order,base,model}
const end=(actions,win=true)=>({actions,win,losses:5,rounds:24})
const reader=(events,step,results)=>k=>{
  const q=recorded([{spent:step,round:13,x:[+(k==='b')]}],results[k],['x'])
  return {advance(n){
    const r=q.advance(n)
    events.push([k,r.paid])
    return r
  }}
}
test('race charges both prefixes and selects only after reaching the same public gate',()=>{
  const events=[],results={a:end(10,false),b:end(10)}
  const r=race(spec,reader(events,3,results),13)
  eq(events,[['a',3],['b',3],['b',7],['a',7]])
  eq([r.spent,r.paired,r.swapped,r.best],[20,true,true,['b']])
  const analysis=audit({results},r,order,13)
  eq([analysis.second,analysis.choseWinner],[true,1])
  eq(audit({results:{...results,a:end(10)}},r,order,13),null)
})
test('preserve the first continuation if the second cannot reach its comparison point',()=>{
  const events=[],results={a:end(11),b:end(18,false)}
  const r=race(spec,reader(events,7,results),13)
  eq([r.spent,r.paired,r.swapped,r.best],[20,false,false,['a']])
  eq(events,[['a',7],['b',6],['a',4],['b',1],['b',2]])
})
test('one favorable terrain cannot activate a different scheduler',()=>{
  const hit={best:['a']},miss={best:[]}
  const row={terrain:'one',won:false,calls:{fixed:miss,round10:hit,round13:miss,round17:miss,simple13:miss,reserve:miss}}
  eq(choose([[row,row],[],[]]).k,'fixed')
  eq(choose([[row,row],[],[{...row,terrain:'two'}]]).k,'round10')
})
