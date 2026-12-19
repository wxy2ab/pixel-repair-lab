import test from 'node:test'
import assert from 'node:assert/strict'
import {select,terrain,profile} from '../scripts/mistvale-evolution-inlet-variety-plan.mjs'
import {context,learn,compare} from '../scripts/mistvale-evolution-inlet-variety-learn.mjs'

const c={mode:'war',size:3,fog:'all',richness:1,townLimits:{actions:2,trade:2,project:1,train:2},victory:'leaders',races:[0,2]}
test('the offline scheduler knows terrain but neither policy can use map id, terrain, races, or seed',()=>{
  const a=terrain(['bbww','mmhf']),b=terrain(['....','....'])
  assert.notEqual(a,b)
  assert.deepEqual(context({...c,seed:123}),context({...c,terrain:a,seed:456,i:12,races:[3,4]}))
  const map={players:2,index:211,i:7600,config:c}
  assert.notEqual(profile(map,a).keys[1],profile(map,b).keys[1])
  assert.deepEqual(profile(map,a).keys[0],profile(map,b).keys[0])
})
test('prefer unseen scenarios without omitting any rule or substituting extra seats',()=>{
  const prior=[],all=[]
  for(const players of [2,3,4])for(const rule of ['eliminate','leaders'])for(const budget of ['open','mixed','strict']){
    const domain=[players,rule,budget].join('/')
    const q={domain,players,keys:[domain,domain,domain,domain,domain]}
    prior.push({...q,index:184,i:prior.length})
    all.push({...q,index:211,i:100+all.length})
    all.push({...q,keys:q.keys.map(k=>k+'-new'),index:212,i:100+all.length})
  }
  const t=select(prior,all)
  assert.deepEqual(t.inventory,[18,18,18,18,18])
  assert.equal(new Set(t.queue.slice(0,18).map(r=>r.domain)).size,18)
  assert.equal(t.queue.length,36)
  assert.ok(t.queue.slice(0,18).every(r=>r.index===212&&r.previous[0]===0))
  assert.ok(t.queue.every((r,j)=>r.players===2+j%3))
  assert.deepEqual(t,select(prior,all.toReversed()))
  assert.throws(()=>select(prior,[...all,all[1]]))
})
const outcome=(win,hash)=>({win,hash,losses:5,rounds:10,timeout:false})
const x=context(c),arms=['base','same','rare','common']
function input(i){
  const rows=[0,1].map(seat=>({
    base:outcome(false,'a'),same:outcome(false,'a'),common:outcome(!seat,'b'),rare:outcome(i===1&&!!seat,'c')
  }))
  return {x,i,results:rows}
}
test('one successful map is insufficient, then rank an alternative on where the primary lost',()=>{
  assert.equal(learn([input(1)],x,arms).player,'base')
  const data=[1,2,3].map(input),model=learn(data,x,arms)
  assert.deepEqual(model.order.slice(0,2),['common','rare'])
  assert.deepEqual(compare(model,input(1).results),{seats:2,base:0,player:1,gained:1,lost:0,
    afterOne:2,afterTwo:2,any:2,variants:6,wins:2})
  assert.throws(()=>learn([input(1),input(1)],x,arms))
  assert.throws(()=>learn([{...input(1),results:[{}]}],x,arms))
  assert.ok(learn([2,3,4].map(input),x,arms).stalled)
})
