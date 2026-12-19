import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,quote,pay,train,collect,totals} from '../scripts/mistvale-evolution-inlet-lance-merlin-budget-learn.mjs'
import {choose,caps} from '../scripts/mistvale-evolution-inlet-lance-merlin-student.mjs'
const c={n:3,goal:'leaders',round:8,back:1,foes:0,guards:0,ground:0,both:1,fall:.1,
  fire3:.4,cover:.1,push:.1,far:5,isolation:0}
const b={hash:'b',win:false,rounds:28,actions:100,losses:37,timeout:false}
const w={hash:'w',win:true,rounds:25,actions:122,losses:30,timeout:false}
test('an unaffordable suffix cannot alter ranking or teach a victory',()=>{
  function run(y){
    const s=fresh(),p=quote(s,c,b)
    const r=pay(b,p.queue,k=>({count:k,y:k===1?b:y}))
    train(s,c,b,p,r)
    assert.deepEqual(r.cut,{k:2,paid:100})
    assert.equal(s.player.all[2],undefined)
    assert.equal(s.search['0/all'][2].paid,1)
    return {s,r}
  }
  assert.deepEqual(run(w),run({...b,actions:800}))
})
test('a fully paid short branch reveals identical longer caps once',()=>{
  const s=fresh(),p={queue:[4,3,2,1],explore:false}
  const calls=[],r=pay(b,p.queue,k=>{
    calls.push(k)
    return k===4?{count:2,y:{...w,actions:90}}:{count:1,y:b}
  })
  assert.deepEqual(calls,[4,1])
  train(s,c,b,p,r)
  assert.deepEqual(caps.map(k=>s.player.all[k].mass),[1,1,1,1])
  assert.equal(s.search['0/all'][2],undefined)
  assert.equal(choose(s.player,c),2)
  assert.equal(quote(s,c,w).selected,quote(s,c,b).selected)
  assert.equal(quote(s,null,b).selected,0)
})
test('hitting an exact cap cannot reveal which subsequent moves will occur',()=>{
  const s=fresh(),p={queue:[1,4,3,2],explore:false}
  const r=pay(b,p.queue,k=>({count:k,y:w}))
  train(s,c,b,p,r)
  assert.deepEqual(Object.keys(s.player.all),['1'])
  assert.deepEqual(r.hits,[1])
  const t=totals()
  collect(t,b,b,[b,w],{learned:r})
  assert.deepEqual([t.learned.gain,t.learned.hit,t.ceiling,t.player.gains],[1,1,1,0])
})
test('repeated dry searches rotate the first attempt, including when all attempts were cut',()=>{
  const s=fresh()
  for(let i=0;i<5;i++){
    const p=quote(s,c,b)
    assert.equal(p.explore,i>=3)
    if(i>=3)assert.equal(p.queue[0],i-2)
    const r=pay(b,p.queue,k=>({count:k,y:{...w,actions:201}}))
    train(s,c,b,p,r)
  }
  assert.deepEqual(s.player,{})
  assert.deepEqual(quote(s,null,b).queue,[])
})
