import test from 'node:test'
import assert from 'node:assert/strict'
import {column,options,player} from '../scripts/mistvale-evolution-inlet-refuge-vanguard.mjs'
import {arms,extra,exceeds,select,queue,learn,summary} from '../scripts/mistvale-evolution-inlet-refuge-retry-learn.mjs'
import {series} from '../scripts/mistvale-evolution-inlet-refuge-retry.mjs'

const end=(win,rounds=9,losses=1)=>({win,rounds,losses,hash:[win,rounds,losses].join('-'),actions:rounds*20})
function row(good,i=0){
  const b=end(false)
  return {i,n:2,b,v:[1,.2],live:'base',order:arms,
    arms:Object.fromEntries(arms.map(k=>[k,{y:good.includes(k)?end(true):b}]))}
}
test('challenge maps never occur twice or displace the unseen chronological suffix',()=>{
  const order=series(360)
  assert.deepEqual(order.slice(0,3),[54,18,27])
  assert.deepEqual(order.slice(72),Array.from({length:288},(_,j)=>72+j))
  assert.deepEqual(order.slice().sort((a,b)=>a-b),Array.from({length:360},(_,j)=>j))
  assert.equal(arms.length,12)
  assert.equal(extra.length,options.length)
  assert.throws(()=>player(options.length))
})
test('a new win counts once for a seat, and already won seats require strict improvement',()=>{
  const r=row(['v3','v5']),p=row(['marksman','v0']),q=row([])
  const result=summary([r,p,q])
  assert.deepEqual(result.search,{initial:1,added:1,open:1,polished:0,learned2:1,fixed2:1})
  assert.equal(result.live.saved,0)
  assert.equal(result.v3.saved,1)
  assert.ok(!exceeds([end(true,9,1),end(true,10,0)],end(true,8,1)))
  assert.ok(exceeds([end(true,9,1),end(true,10,0)],end(true,8,0)))
  assert.ok(!exceeds([end(false)],end(true)))
})
test('an empty player sticks to the baseline and the next player learns from past outcomes',()=>{
  const r=row(['v3'])
  assert.equal(select(learn([]),r.v),'base')
  const model=learn([r,row(['v3'],1)])
  assert.equal(select(model,r.v),'v3')
  assert.equal(queue(model,r.v,r.b)[0],'v3')
  assert.equal(select(model,null),'base')
  const q=row(['v4'],2)
  assert.equal(select(model,q.v),'v3')
  assert.equal(select(learn([{...q,v:null}]),r.v),'base')
})
test('a mounted finisher and a ranged lead are distinct, unavailable troops are excluded',()=>{
  const line=[{id:1,hp:42,mp:5},{id:2,hp:50,mp:8},{id:3,hp:50,mp:8,acted:true}]
  const range=new Map(line.map((u,j)=>[u,{mp:u.mp,reach:j?1:3,mobility:{},attacks:[{damage:8,strikes:3}]}]))
  const P={distance:()=>18},c={line,range}
  assert.deepEqual(column(P,c,{},'ranged').map(t=>t.id),[1,2])
  assert.deepEqual(column(P,c,{},'fast').map(t=>t.id),[2,1])
  line[0].guard=true
  assert.deepEqual(column(P,c,{},'ranged').map(t=>t.id),[2])
})
