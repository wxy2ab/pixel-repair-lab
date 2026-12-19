import test from 'node:test'
import assert from 'node:assert/strict'
import {active,driver} from '../scripts/mistvale-evolution-inlet-lance-osprey-timing.mjs'
import {select,learn,check} from '../scripts/mistvale-evolution-inlet-lance-osprey-timing-run.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-lance-osprey-bill.mjs'
const eq=assert.deepEqual
const buy={kind:'economy',op:'buy',type:'gem'},train={kind:'economy',op:'train',type:'vigor',id:1}
const p={i:1,r:4,probability:.13,price:11,type:'vigor',actions:[buy,train]}
const end={kind:'end'}
test('Early spending reads the refreshed board after payment, does not plan using stale gold, pays once',()=>{
  eq([3,4,5,8,9].map(active),[false,true,true,true,false])
  const events=[],reads=[],calls=[]
  const build=()=>v=>{
    reads.push(v.gold)
    return {next:()=>end}
  }
  const start=driver(build,{arm:'early-vigor'},(_M,v,_net,mode)=>{
    calls.push([v.round,mode])
    return p
  })({},{notify:e=>events.push(e)})
  eq(start({round:3,gold:30}).next(),end)
  const turn=start({round:4,gold:22})
  eq(turn.next(),buy)
  eq(turn.next({round:4,gold:17}),train)
  eq(reads,[30])
  eq(turn.next({round:4,gold:11}),end)
  eq(start({round:6,gold:13}).next(),end)
  eq(calls,[[4,'vigor']]);eq(reads,[30,11,13])
  const before=[1,3,end],ref={data:{trace:[before,[0,4,buy],[0,4,end]]}}
  const one={data:{hash:'x',trace:[before,[0,4,buy],[0,4,train],[0,4,end]]},
    orders:[events.map((e,k)=>({...e,offset:k+1,stage:'command/'+e.stage}))]}
  const verify=()=>check(one,ref,0,'early-vigor',{y:{hash:'x'},off:2},p)
  verify()
  one.data.trace[2][2]=end
  assert.throws(verify)
  assert.throws(()=>driver(build,{arm:'x'}))
  eq(driver(build,{arm:'keep'}),build)
})
test('Late spending preserves earlier orders and waits for the end request in rounds 4 to 8',()=>{
  const move={kind:'move',id:3}
  const build=()=>()=>{
    const sequence=[move,end]
    return {next:()=>sequence.shift()}
  }
  let count=0
  const start=driver(build,{arm:'late-vigor'},()=>{count++;return p})({},{notify(){}})
  for(const round of [1,2,3,4,5]){
    const t=start({round})
    eq(t.next(),move)
    if(round===4){eq(count,0);eq(t.next(),buy);eq(t.next(),train)}
    eq(t.next(),end)
  }
  eq(count,1)
})
test('Opening policy starts unchanged, learns only paid outcomes and reverts after losses',()=>{
  const model={},c='3/leaders',k='early-mist'
  const add=(win,complete)=>learn(model,[{b:{win:!win},ys:{[k]:{win}}}],c,{receipts:[{seat:0,k,complete}]})
  add(true,false)
  eq(select(model,c),'keep')
  add(true,true)
  eq(select(model,c),k)
  add(false,true)
  eq(select(model,c),'keep')
})
test('Expense comparison excludes both originally cut trials and wins beyond the matched stopping point',()=>{
  const b={win:false,hash:'b'},ys={win:{win:true,hash:'a',actions:20}}
  const r={seat:0,k:'win',complete:true,cost:20}
  const rows=[{j:2,rows:[{b,ys}],logs:{test:{receipts:[{...r,cost:4,complete:false},r]}}}]
  eq(compare(rows,'test',23).rescued.length,0)
  eq(compare(rows,'test',24).rescued.length,1)
  eq(compare(rows,'test',24).cuts,1)
  assert.throws(()=>compare(rows,'test',25))
})
