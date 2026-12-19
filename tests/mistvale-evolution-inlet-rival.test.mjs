import assert from 'node:assert/strict'
import test from 'node:test'
import {predict,best} from '../scripts/mistvale-evolution-inlet-rival-model.mjs'
import {labels} from '../scripts/mistvale-evolution-inlet-rival-data.mjs'
import {train,assess} from '../scripts/mistvale-evolution-inlet-rival-learn.mjs'
import {ranking,decision} from '../scripts/mistvale-evolution-inlet-rival-route.mjs'
import {prepare,evaluate,predictPage,trainGain,summary} from '../scripts/mistvale-evolution-inlet-rival-policy.mjs'

const zeros=()=>Array(45).fill(0)
function option(side,value){
  const x=zeros()
  x[0]=1;x[17]=+(side===1);x[20]=value;x[37]=value
  return {side,x}
}
const weights={winner:zeros(),threat:zeros()}
weights.threat[20]=1
weights.winner[20]=-1
const y=(win,rounds=9,losses=2)=>({win,rounds,losses,timeout:false})
const r={seat:1,choices:[option(1,1),option(2,2)],base:y(false),ys:[y(false),y(true)],links:['a','b'],threat:1,winner:0}
const page={n:3,rows:[r]},priors={...weights,gain:Array(20).fill(0),live:'original',search:'original'}
test('Threat label rotates seats, checks the attacked unit and ignores earlier actions and own attacks',()=>{
  const hit=(k,round,id)=>[k,round,{kind:'attack',id:1,target:id}]
  const d={trace:[hit(0,4,8),hit(1,4,8),hit(0,5,7),hit(2,11,8),hit(0,11,8)],result:{winner:0}}
  assert.deepEqual(labels({players:3},d,1,8,1,4,r.choices),{threat:0,winner:1,timeout:false})
  assert.deepEqual(labels({players:3},d,1,8,1,4,[r.choices[1]]),{threat:-2,winner:0,timeout:false})
  d.trace=[hit(0,12,8)];d.result={winner:null,reason:'timeout'}
  assert.deepEqual(labels({players:3},d,1,8,0,4,r.choices),{threat:-1,winner:-1,timeout:true})
})
test('Outside option remains valid under extreme weights and inputs fail closed',()=>{
  assert.deepEqual(predict([1000],[{x:[-1]}]),{p:[0],none:1})
  assert.deepEqual(predict([1000],[{x:[1]},{x:[1]}]),{p:[.5,.5],none:0})
  assert.throws(()=>predict([1],[{x:[1,2]}]))
  assert.throws(()=>predict([NaN],[{x:[1]}]))
  assert.equal(best([.3,.3,.2]),0)
})
test('Predictor fits opposite targets and gives a whole map one vote',()=>{
  const a=train([page]),b=train([{...page,rows:[r,r,r]}])
  assert.deepEqual(a,b)
  assert.equal(best(predict(a.threat,r.choices).p),1)
  assert.equal(best(predict(a.winner,r.choices).p),0)
  const q=assess(a,[{rows:[r,{...r,winner:-2,threat:-1}]}])
  assert.equal(q.threat.events,1)
  assert.equal(q.threat.opportunities,2)
  assert.equal(q.winner.unavailable,1)
  assert.throws(()=>train([{rows:[{...r,winner:2}]}]))
})
test('Live choices cannot read future labels or seat outcomes',()=>{
  const bad=()=>{throw Error('Outcome leak')}
  const {seat,choices}=r
  const safe=Object.defineProperties({seat,choices},Object.fromEntries(['base','ys','threat','winner','links'].map(k=>[k,{get:bad}])))
  assert.deepEqual(predictPage(priors,3,[safe]),predictPage(priors,3,[r]))
  const {list}=ranking(priors,3,1,r.choices)
  assert.deepEqual(list.threat,[1,0]);assert.deepEqual(list.winner,[0,1])
  assert.deepEqual(list.initiative,[1,0]);assert.deepEqual(list.nearest,[0,1])
  assert.equal(decision({...priors,live:'threat'},3,1,r.choices).rank,1)
  assert.throws(()=>decision({...priors,live:'undefined'},3,1,r.choices))
})
test('Within-seat training uses actual wins, rejects label reversal, and is invariant to duplicating seats within a map',()=>{
  const gain=trainGain([page],weights)
  assert.deepEqual(gain,trainGain([{...page,rows:[r,r]}],weights))
  const opposite=trainGain([{...page,rows:[{...r,ys:[...r.ys].reverse()}]}],weights)
  assert.deepEqual(ranking({...priors,gain},3,1,r.choices).list.learned,[1,0])
  assert.deepEqual(ranking({...priors,gain:opposite},3,1,r.choices).list.learned,[0,1])
})
test('Search order can improve before live promotion. Different player counts cannot promote one another',()=>{
  const full={...page,rows:[r,r,r]},result=evaluate(full,predictPage(priors,3,full.rows))
  const h={page:full,result}
  assert.equal(prepare([h],3,weights).live,'original')
  assert.equal(prepare([h],3,weights).search,'initiative')
  assert.equal(prepare([h,h],3,weights).live,'initiative')
  assert.equal(prepare([h,h],4,weights).live,'original')
  assert.equal(summary([h,h]).solved,6)
  assert.equal(summary([h,h]).scores.threat.tries,6)
})
test('The stored frontier keeps tradeoffs, including defeats when measuring search cost',()=>{
  const t={...r,choices:[...r.choices,option(3,3)],ys:[y(true,9,2),y(true,10,1),y(true,11,2)],links:['a','b','c']}
  const p={n:4,rows:[t,{...t,ys:[y(false),y(false),y(false)]}]}
  const picks=predictPage(priors,p.n,p.rows),q=evaluate(p,picks)
  assert.deepEqual(q.best[0].front.map(v=>v.link),['a','b'])
  assert.equal(q.solved,1);assert.equal(q.scores.live.tries,4)
  picks[0].search=[1,1,2]
  assert.throws(()=>evaluate(p,picks))
})
