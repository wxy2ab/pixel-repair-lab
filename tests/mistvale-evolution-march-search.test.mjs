import assert from 'node:assert/strict'
import test from 'node:test'
import {combine} from '../scripts/mistvale-evolution-march-recover.mjs'
import {classify} from '../scripts/mistvale-evolution-march-misses.mjs'
import {supply,switchAtMenu} from '../scripts/mistvale-evolution-duty-supply.mjs'
import {propose,verifyPrefix} from '../scripts/mistvale-evolution-duty-relay-search.mjs'
import {spending} from '../scripts/mistvale-evolution-march-archive.mjs'

test('a five-round budget window counts executed orders by the selected seat only',()=>{
  const trace=[[2,4,{kind:'hireHero',hero:1}],[2,5,{kind:'hireHero',hero:2}],
    [1,5,{kind:'economy',op:'build',type:'hall'}],[2,6,{kind:'attack',id:3}],
    [2,7,{kind:'economy',op:'upgrade',type:'market'}],[2,9,{kind:'recruit',type:'archer'}],
    [2,10,{kind:'recruit',type:'archer'}]]
  assert.deepEqual(spending(trace,2,5),[[5,'hireHero',2],[7,'upgrade','market'],[9,'recruit','archer']])
})

test('keep each proven victory, shorten existing wins without inflating coverage',()=>{
  const win=(id,rounds,losses)=>({id,orders:[],result:{rounds,losses,win:true}})
  const s={ids:['A','B','C','D'],best:[win('A',12,18),win('B',20,12)],remaining:['C','D'],
    training:{after:13,total:15}}
  const result=combine(s,[win('A',14,4),win('B',20,11),win('C',7,8),win('C',5,10)])
  assert.deepEqual(result.best,[s.best[0],win('B',20,11),win('C',5,10)])
  assert.deepEqual([result.training.after,result.added,result.improved,result.remaining],[14,['C'],['B'],['D']])
  assert.throws(()=>combine(s,[win('unknown',12,11)]))
})
test('timing, ranking, missing area and wrong side remain disjoint',()=>{
  const p={x:4,y:4},q={x:10,y:5}
  const t={called:true,seat:2,players:3,actual:{step:3,own:p,foe:q,other:0}}
  const right={side:1,own:p,foe:q},far={...right,own:q},wrong={...right,side:2}
  const pool=[right,far,wrong]
  assert.equal(classify({...t,called:false}),'silent')
  assert.equal(classify({...t,actual:null}),'outside')
  assert.equal(classify({...t,actual:{step:2}}),'early')
  assert.equal(classify(t,pool,[right]),'top')
  assert.equal(classify(t,pool,[wrong,right]),'alternate')
  assert.equal(classify(t,pool,[wrong]),'opponent')
  assert.equal(classify(t,pool,[wrong,far]),'position')
  assert.equal(classify(t,[far],[far]),'missing')
})
test('same supply switch from the public menu is recorded once, before handoff',()=>{
  const options=['levy','battery'].map(name=>({name,x:{round:5,risk:0,threats:0}}))
  assert.equal(switchAtMenu(options),1)
  assert.equal(switchAtMenu(options.toReversed()),1)
  assert.equal(switchAtMenu(options.slice(0,1)),0)
  const events=[],memory={},act={kind:'recruit',type:'archer'}
  const M={v1313Turn:(_,ctx)=>{
    assert.equal(ctx.memory,memory)
    assert.equal(ctx.decide('opening',options),0)
    assert.equal(ctx.decide('strategy',options),1)
    assert.equal(ctx.decide('strategy',options),0)
    return {next:()=>act}
  }}
  const run=supply(M,{notify:t=>events.push(t),memory,fallback:v=>v.round},null,'supply')
  assert.equal(run({round:4}),4)
  const driver=run({round:5})
  assert.equal(driver.next(),act)
  driver.next()
  assert.equal(run({round:6}),6)
  assert.equal(events.length,1)
  assert.deepEqual([events[0].from,events[0].to,events[0].action],['levy','battery',act])
})
test('a promising new continuation can itself be extended, without repeating a script',()=>{
  const t={k:0,script:[{role:'flank',start:1}],active:[10,11,14],until:20,grade:[0,1]}
  const choice=propose([t])
  assert.deepEqual(choice,{parent:0,script:[...t.script,{role:'first',start:11}]})
  const child={...t,k:1,script:choice.script,active:[10,13],grade:[1,-17]}
  const next=propose([t,child])
  assert.equal(next.parent,1)
  assert.deepEqual(next.script.at(-1),{role:'flank',start:14})
  const failed={...child,grade:[0,0]}
  assert.equal(propose([t,failed]).script.at(-1).start,15)
  assert.equal(propose([{...t,active:[20]}]),null)
  assert.equal(propose([{...t,active:[24],until:29}]),null)
})
test('counterfactual must agree on every player action before its first actual turn',()=>{
  const a={trace:[[0,7,'move'],[1,7,'end'],[0,8,'attack'],[1,8,'end']]}
  const b=structuredClone(a)
  b.trace[3][2]='move'
  verifyPrefix(a,b,8,1)
  b.trace[2][2]='move'
  assert.throws(()=>verifyPrefix(a,b,8,1))
  assert.throws(()=>verifyPrefix(a,a,9,1))
})
