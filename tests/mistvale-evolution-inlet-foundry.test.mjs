import test from 'node:test'
import assert from 'node:assert/strict'
import {investment,offer,snapshot} from '../scripts/mistvale-evolution-inlet-foundry-policy.mjs'
import {summarize,windowOf} from '../scripts/mistvale-evolution-inlet-foundry-run.mjs'

const hall={kind:'economy',op:'build',type:'hall'}
const citadel={kind:'economy',op:'capital',type:'citadel'}
const mill={kind:'economy',op:'upgrade',type:'mill'}
const quarry={kind:'economy',op:'build',type:'quarry'}
const trade={kind:'economy',op:'buy',type:'gem',amount:1}
test('the two decisions follow the real completion date, not a fixed opening',()=>{
  for(const first of [4,5,6,7]){
    assert.equal(investment(citadel,first+1,first,-10,'hall',true),'hall')
    assert.equal(investment(citadel,first+2,first,-10,'hall',true),undefined)
    assert.equal(investment(citadel,first+1,first,-10,'hall',false),undefined)
    assert.equal(investment(mill,first+2,first,first+1,'quarry',true),'quarry')
    assert.equal(investment(mill,first+2,first,-10,'quarry',true),undefined)
    assert.equal(investment(trade,first+2,first,first+1,'quarry',true),undefined)
    assert.equal(investment(mill,first+2,first,first+1,'hall',true),undefined)
  }
})
test('both quotes must be possible and a quarry cannot replace itself',()=>{
  const M={economy:{plotIndex:()=>42,quote:(s,a)=>a.type===s.deny?null:{cost:{wood:2}}}}
  assert.equal(offer(M,{},citadel,'hall').action.index,42)
  assert.equal(offer(M,{},citadel,'hall').changed,true)
  assert.equal(offer(M,{},quarry,'quarry').changed,false)
  for(const deny of ['mill','quarry'])assert.equal(offer(M,{deny},mill,'quarry').changed,false)
})
test('stock and flow are copied so receipts cannot change as a trade is executed',()=>{
  const stock={wood:8},production={metal:1}
  const M={ecoStock:()=>stock,economy:{production:()=>production},income:()=>7,v11Orders:{funds:()=>31}}
  const before=snapshot(M,{gold:[11,99]})
  stock.wood=4
  production.metal=3
  assert.deepEqual(before,{stock:{wood:8},production:{metal:1},gold:11,funds:31,income:7})
})
test('eligibility uses the own-side prefix ending at a caravan capital order',()=>{
  const trace=[[1,4,hall],[1,4,quarry],[0,5,hall],[0,6,citadel],[0,7,quarry]]
  const one={data:{trace},orders:[[{round:6,offset:3,action:citadel}],[]]}
  assert.deepEqual(windowOf(one,0),{built:5,round:6,offset:3,ready:true})
  trace[1]=[0,4,quarry]
  assert.equal(windowOf(one,0).ready,false)
  assert.equal(windowOf(one,1),null)
})
test('flipping an existing grid loss differs from solving a previously uncovered seat',()=>{
  const t=(win,hash)=>({result:{win,hash,timeout:false}})
  const a={i:5,seat:2,caravan:t(false,'A'),hall:t(false,'B'),quarry:t(true,'C')}
  const summary=summarize([{...a,old:{line:{win:true}}},{...a,i:6,old:{line:{win:false}}}])
  assert.equal(summary.byArm.quarry.gained,2)
  assert.equal(summary.distinct,6)
  assert.deepEqual(summary.rescued,[[6,2]])
})
