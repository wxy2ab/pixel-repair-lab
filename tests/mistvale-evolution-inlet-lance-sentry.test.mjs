import test from 'node:test'
import assert from 'node:assert/strict'
import {actions} from '../scripts/mistvale-evolution-inlet-ferry-lineup.mjs'
import {input} from '../scripts/mistvale-evolution-inlet-lance-sentry-field.mjs'
import {create,exportPolicy,learn,plan,step} from '../scripts/mistvale-evolution-inlet-lance-sentry-policy.mjs'
import {rules,allocate} from '../scripts/mistvale-evolution-inlet-lance-sentry-search.mjs'
import {pool} from '../scripts/mistvale-evolution-inlet-lance-sentry-escrow.mjs'
import {contrast} from '../scripts/mistvale-evolution-inlet-lance-sentry-stats.mjs'
import {fit,predict} from '../scripts/mistvale-evolution-inlet-lance-sentry-alert.mjs'

const field=(round,seat=0)=>new Proxy({race:2,late:seat,round},{get:(t,k)=>t[k]??0})
const views=[0,1].map(k=>({4:{f:field(4,k)},6:{f:field(6,k)}}))
const positions=[0,1].map(seat=>({i:42,seat,x:field(6,seat),f:field(6,seat),
  b:{actions:50,rounds:12,losses:2,win:!seat,hash:'same'},
  offset:{1:0,4:10,6:20},order:actions.map(t=>t.name)}))
const winner={actions:34,rounds:11,win:true,losses:1}

test('Non-public metadata has no model weight, missing fields fail closed',()=>{
  const a=field(4),b=field(4)
  Object.assign(b,{seed:2147,map:9100,win:true,actions:77,winner:0})
  assert.deepEqual(input(a),input(b))
  assert.throws(()=>input({round:4,race:3}),/Invalid/)
})
test('The frozen wait decision never consumes R4 and cannot change with a future observation',()=>{
  const m=exportPolicy(create(field(4)))
  m.maps=20;m.route='wait'
  for(const h of Object.values(m.heads)){
    h.base[0]=-.3
    Object.values(h.arms)[0].rescue[0]=.55
  }
  assert.equal(step(m,field(4)),'base')
  assert.equal(step(m,null),'base')
  const picked=step(m,field(6))
  assert.equal(actions.find(t=>t.name===picked).start,6)
  const early=step(m,field(4),'risk')
  assert.equal(actions.find(t=>t.name===early).start,4)
  assert.equal(plan(m,views[0]).route.risk,early)
  assert.equal(plan(m,views[0]).route.auto,picked)
})
test('Learner rejects a lone seat and cannot mutate a committed policy',()=>{
  const s=create(field(4)),m=exportPolicy(s),frozen=structuredClone(m)
  const trials=Object.fromEntries(actions.map(t=>[t.name,{y:winner}]))
  assert.throws(()=>learn(s,[positions[0]],views,[]),/sealed duel/)
  learn(s,positions.map(t=>({...t,trials})),views,views.map(v=>plan(m,v)))
  assert.equal(s.maps,1)
  assert.deepEqual(m,frozen)
  assert.notDeepEqual(exportPolicy(s).heads,m.heads)
})
test('A single-board budget cannot merge different games, overspend or read incomplete trials',()=>{
  const wrong=structuredClone(positions.map(({b,seat,order})=>({b,seat,order})))
  wrong[1].b.hash='elsewhere'
  assert.throws(()=>pool([],wrong,()=>{}))
  for(const mode of rules){
    assert.throws(()=>allocate([],wrong,mode,()=>{}))
    assert.throws(()=>allocate([],positions,mode,()=>({paid:1,y:winner})),/charge/)
    let calls=0
    const runs=allocate([],positions,mode,(_k,_a,_cut,room)=>{calls++;return {paid:room}})
    assert.equal(calls,1)
    assert.equal(runs[0].spent+runs[1].spent,200)
    assert.deepEqual(runs.flatMap(t=>t.best),[])
  }
})
test('Donated quota resumes the actual pending suffix without recharging or reading ahead',()=>{
  const asked=[]
  const runs=pool([],positions,(seat,name,cut,done,left)=>{
    asked.push({seat,name,cut,done,left})
    const y=seat===0?winner:{...winner,actions:145}
    const cost=y.actions-cut-done
    return cost>left?{cost:left}:{cost,y}
  })
  assert.deepEqual(asked.slice(0,3).map(t=>[t.seat,t.done,t.left]),[[0,0,100],[1,0,100],[1,100,66]])
  assert.equal(asked[1].name,asked[2].name)
  assert.deepEqual(runs[1].log.slice(0,2).map(t=>[t.status,t.paid]),[['cap',100],['hit',45]])
  assert.ok(runs.every(t=>t.best.length))
  assert.equal(runs[0].spent+runs[1].spent,200)
})
test('The common prefix is debited once. Logical quotas still account for both prefixes',()=>{
  const first=actions.find(a=>a.start===6).name
  const pair=positions.map(t=>({...t,b:{...t.b,win:true},order:[first,...t.order.filter(a=>a!==first)]}))
  const runs=pool([],pair,(seat,a,cut,done,left)=>a===first?{cost:winner.actions-cut,y:winner}:{cost:left})
  assert.deepEqual(runs.map(t=>t.log[0].prefix),[20,0])
  assert.deepEqual(runs.map(t=>t.log[0].virtual),[20,20])
  assert.equal(runs[0].spent+runs[1].spent,200)
})
test('The replay reader cannot report free trials or vanish with unspent budget',()=>{
  for(const read of [()=>({cost:0,y:winner}),()=>({cost:10}),()=>({cost:200}),()=>({cost:-1})]){
    assert.throws(()=>pool([],positions,read),/metering/)
  }
})
test('Uncertainty is calculated on paired map differences with repeatable draws',()=>{
  assert.equal(contrast([]),null)
  assert.deepEqual(contrast([0,0]),{net:0,lo:0,hi:0,better:0,worse:0})
  assert.deepEqual(contrast([1,-1,1]),contrast([1,-1,1]))
})
test('The burst model fits a higher probability for demonstrated exposure',()=>{
  const w=fit([{x:[1,1],y:1},{x:[1,0],y:0}])
  assert.ok(predict(w,[1,1])>predict(w,[1,0]))
})
