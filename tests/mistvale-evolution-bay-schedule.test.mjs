import test from 'node:test'
import assert from 'node:assert/strict'
import {begin,add,record,rank,next,evaluate,reveal,walk,modes} from '../scripts/mistvale-evolution-bay-schedule.mjs'
import {families} from '../scripts/mistvale-evolution-harbor-family.mjs'
const arms=['base',...Object.values(families).flat()]
function example(index){
  const one={pairs:1,doses:1,city:0,fog:0}
  const results=Object.fromEntries(arms.map(a=>[a,{hash:a,win:['surge','solo','cross'].includes(a),
    actions:10,rounds:a==='solo'?8:9,losses:a==='cross'?7:2,timeout:false}]))
  return {index,one,players:4,i:2,seat:1,results,
    contact:Object.fromEntries(arms.map(a=>[a,{in:null,out:null}]))}
}
const history=[record(example(1)),record(example(2))]
test('blind prefixes permit repeated improvements and retain the better incumbent',()=>{
  const r=example(3)
  let s=begin({...r,results:{base:r.results.base},contact:{base:r.contact.base}})
  assert.throws(()=>rank(history,{...s,index:2},'adaptive'))
  assert.equal(next(history,s,'adaptive').arm,'surge')
  for(const a of ['surge','solo','cross'])s=add(s,reveal(r,a))
  const q=evaluate(s)
  assert.deepEqual(q.steps,['surge','solo'])
  assert.equal(q.best,'solo')
  assert.equal(q.repeated,true)
  assert.equal(q.rescued,true)
  assert.throws(()=>add(s,reveal(r,'surge')))
  assert.throws(()=>add(s,{...reveal(r,'watch'),hash:'surge'}))
})
test('same initial plan, equal budgets, no repeated arm and no unseen scores',()=>{
  const a=example(3)
  const keys=Object.entries(families)
  const group=arm=>keys.find(([k,v])=>v.includes(arm))[0]
  for(const mode of modes){
    const all=walk(history,a,mode,12).map(t=>t.option.arm)
    assert.equal(all[0],'surge')
    assert.equal(new Set(all).size,12)
    const groups=n=>new Set(all.slice(0,n).map(group)).size
    if(mode==='depth')assert.equal(groups(3),1)
    if(mode==='spread')assert.equal(groups(4),4)
    if(mode==='adaptive')assert.equal(groups(2),2)
    const locked=example(3)
    for(const k of arms)if(k!=='base'&&k!=='surge'){
      Object.defineProperty(locked.results,k,{get(){throw Error('future')}})
      Object.defineProperty(locked.contact,k,{get(){throw Error('future')}})
    }
    assert.equal(next(history,add(begin(locked),reveal(locked,'surge')),mode).arm,all[1])
  }
})
test('search reacts to a failed first attempt without reading later results',()=>{
  const examples=[]
  for(let i=0;i<24;i++){
    const r=example(1)
    r.results.surge.win=false
    r.results.solo.win=i%2===0
    r.results.cross.win=i%2===1
    r.contact.surge=i%2?{out:{round:4,killed:true}}:{in:{round:4,killed:true}}
    examples.push(record(r))
  }
  const choose=contact=>{
    const r=example(3)
    r.contact.surge=contact
    r.results.surge.win=false
    return rank(examples,add(begin(r),reveal(r,'surge')),'adaptive')[0].arm
  }
  assert.equal(choose({in:{round:4,killed:true}}),'solo')
  assert.equal(choose({out:{round:4,killed:true}}),'cross')
})
