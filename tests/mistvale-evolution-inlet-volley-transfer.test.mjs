import test from 'node:test'
import assert from 'node:assert/strict'
import {proof,divergence} from '../scripts/mistvale-evolution-inlet-volley-transfer-archive.mjs'
import {balance,budget,orderFromFirst,later,report} from '../scripts/mistvale-evolution-inlet-volley-transfer.mjs'

function pair(){
  const a={kind:'attack',id:1,target:8,attack:0},b={kind:'attack',id:2,target:9,attack:0}
  const orders=[a,b].map((action,offset)=>({offset,round:14,stage:'command/volley',why:offset?'redirect':'opening',action}))
  const observations=orders.map(({offset,round,why,action})=>({offset,value:{stage:'volley',round,why,action,mode:'screen',
    ...(!offset&&{target:8,partner:2,kill:.8,score:11,left:[[1,.2],[0,.8]]})}}))
  return {data:{trace:[[0,14,a],[0,14,b]],hash:'one'},orders:[orders],observations}
}
test('verify issued commands, attack order, reserved partner, residual mass and actual change',()=>{
  assert.equal(proof(pair(),0,'screen').counts.redirect,1)
  for(const change of [p=>p.data.trace[1][0]=1,p=>p.observations[0].value.partner=7,
    p=>p.observations[0].value.left.pop(),p=>p.orders[0][1].offset=7,p=>p.observations[1].value.mode='relay']){
    const p=pair()
    change(p)
    assert.throws(()=>proof(p,0,'screen'))
  }
  const p=pair(),q=pair()
  q.orders[0].pop()
  assert.equal(divergence(p,q,0),null)
  q.data.hash='two'
  q.data.trace[1][2].target=10
  assert.deepEqual(divergence(q,p,0).why,['fallback','redirect'])
  assert.equal(divergence(q,p,0).diff,'target')
})
test('follow-up timing stops at seat or round boundaries and distinguishes shooter and weapon',()=>{
  const p=pair(),a=p.data.trace[1][2],d={actions:[null,a],offset:0,round:14}
  const changed={...a,id:77}
  assert.deepEqual(later(d,[[0,14,changed],[0,14,a]],0),{sameAttack:1,targetHit:0})
  for(const [seat,round] of [[0,15],[2,14]]){
    assert.deepEqual(later(d,[[0,14,{...a,attack:1}],[seat,round,a]],0),{sameAttack:null,targetHit:0})
  }
})
const result=(hash,win,rounds=18,losses=4)=>({hash,win,rounds,losses,actions:10,timeout:false})
const base=result('b',false),win=result('w',true)
const row=(i,r)=>({cell:'cell',board:1,i,results:{base,focus:base,relay:base,screen:win,...r}})
test('seat clustering, first-board ranking, duplicates and strict improvements have distinct meanings',()=>{
  const ts=[row(1,{}),row(1,{}),row(2,{relay:win,screen:base})]
  assert.deepEqual(balance(ts,'screen','relay'),{delta:1,up:1,down:1,equal:0,twoSided:1})
  assert.deepEqual(orderFromFirst(ts)({cell:'cell'}),['screen','relay','focus'])
  assert.throws(()=>orderFromFirst([{...ts[0],board:2}]))
  const seats=[row(1,{}),row(2,{base:win,focus:result('x',true,17,5),relay:result('y',true,17)})]
  const order=()=>['focus','relay','screen']
  assert.deepEqual(budget(seats,order,3),{calls:5,commands:50,timeouts:0,duplicates:2,rescues:1,polished:1})
  assert.equal(budget(seats,order,1).polished,0)
  assert.throws(()=>budget(seats,()=>['relay','focus','relay'],2))
})
test('both 13-map panels match the sealed replay evidence, with no resimulation',()=>{
  const {stats:{first,second,persistence},cases}=report(true)
  assert.deepEqual([first.all.seats,second.all.seats,cases.length],[36,36,8])
  assert.equal(first.all.calls+second.all.calls,150)
  assert.deepEqual([second.all.changed,second.all.redirects,second.all.afterRemoval,
    second.all.targetHitLater,second.all.sameShotLater],[23,15,15,14,4])
  assert.deepEqual([second.byPlayers[3].screenVsRelay.delta,second.byPlayers[4].screenVsRelay.delta],[4,-3])
  assert.deepEqual([persistence.focus.both,persistence.relay.both,persistence.screen.both],[0,0,1])
  assert.deepEqual(second.budgets.locked.map(t=>[t.rescues,t.polished]),[[3,5],[5,7],[7,7]])
  assert.deepEqual(cases.filter(t=>t.credit.rescued).map(t=>[t.i,t.seat]),[[432050,1]])
})
