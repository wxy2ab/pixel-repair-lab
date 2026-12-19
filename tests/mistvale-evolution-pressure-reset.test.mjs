import test from 'node:test'
import assert from 'node:assert/strict'
import {reset,comparePrefix,selected,summarize} from '../scripts/mistvale-evolution-pressure-reset.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {suffix} from '../scripts/mistvale-evolution-pressure-reset-paths.mjs'

test('a detour can rejoin an identical command suffix but the triggering move stays visible',()=>{
  const a=[0,1,2,3,4,5,6],b=[0,4,2,3,5,6]
  assert.deepEqual(suffix(a,b,1),{common:2,divert:[1,2,3,4],reset:[4,2,3]})
  assert.deepEqual(suffix(a,a,1),{common:5,divert:[1],reset:[1]})
  assert.deepEqual(suffix([0,1],[0,2],1),{common:0,divert:[1],reset:[2]})
})

test('discard the queue once and keep the original move with the same memory',()=>{
  const memory={visited:0},events=[]
  let calls=0
  const original={kind:'move',id:9,x:40,y:10},action={...original,y:9}
  const ctx={memory,notify:e=>events.push(e),fallback(v){
    calls++
    memory.visited++
    assert.equal(v.x,calls===1?39:40)
    return {next:()=>calls===1?original:{kind:'end'}}
  }}
  const driver=reset(null,ctx,null,(_,t)=>v=>{
    assert.equal(t.memory,memory)
    let live=t.fallback(v)
    return {next(w){
      if(!live)return (live=t.fallback(w)).next(w)
      const first=live.next(w)
      t.notify({stage:'pressure',round:3,original:first,action})
      live=null
      return action
    }}
  })({x:39})
  assert.deepEqual(driver.next({x:39}),original)
  assert.equal(calls,1)
  assert.deepEqual(driver.next({x:40}),{kind:'end'})
  assert.equal(calls,2)
  assert.equal(memory.visited,2)
  assert.deepEqual(events,[{stage:'reset',round:3,original,action:original,alternative:action}])
})
test('full prefix includes the trigger and is observed from the correct seat',()=>{
  const first=[0,12,{kind:'end'}],original={kind:'move',id:1,x:3,y:5},action={...original,y:7}
  const event={stage:'pressure',original,action,offset:1,round:12}
  const game=(order,events=[])=>{
    const trace=[first,[1,12,order]]
    return {events,trace,combat:5,terrain:'t',hash:traceHash(trace)}
  }
  const base=game(original),variant=game(action,[event])
  const e={...event,action:original,alternative:action,stage:'reset'},same=game(original,[e])
  assert.equal(comparePrefix(1,base,variant,same).hash,base.hash)
  assert.throws(()=>comparePrefix(0,base,variant,same))
  assert.throws(()=>comparePrefix(1,base,variant,game(action,[e])))
  const wrong=structuredClone(same)
  wrong.trace[0][0]=2
  wrong.hash=traceHash(wrong.trace)
  assert.throws(()=>comparePrefix(1,base,variant,wrong))
})
test('cohorts merge by physical seat even when two seats share a map',()=>{
  const row=(seat,a,b)=>({i:123,seat,results:{control:{win:a},trial:{win:b}}})
  const cohort=selected([row(1,false,true),row(2,true,false)],[{id:'123-1'}])
  assert.deepEqual(cohort.ids,['123-1','123-2'])
  const item=(id,x,y,z)=>({id,outcomes:{control:{win:x},reset:{win:y},divert:{win:z}}})
  const summary=summarize([item('123-1',false,true,true),item('123-2',true,true,false)],cohort)
  assert.equal(summary.n,2)
  assert.deepEqual(summary.resetVsControl,{won:['123-1'],lost:[]})
  assert.deepEqual(summary.divertVsReset,{won:[],lost:['123-2']})
})
