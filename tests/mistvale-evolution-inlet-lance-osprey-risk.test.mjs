import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fit,predict,evaluate} from '../scripts/mistvale-evolution-inlet-lance-osprey-risk.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-11,a+' vs '+b)
const rows=Array.from({length:128},(_,i)=>{
  const a=i%2,b=(i>>1)%2,c=(i>>2)%2
  return {x:[1,a,0,1,.7,1/6,1,b,c,b,1e4*b,...Array(12).fill(0)],y:[a,b,c]}
})
test('independent heads use distinct inputs even with constant and collinear columns',()=>{
  const original=structuredClone(rows),model=fit(rows)
  assert.equal(model.n,23)
  assert.deepEqual(rows,original)
  assert.deepEqual(model,fit(rows))
  assert.deepEqual(model,JSON.parse(JSON.stringify(model)))
  const [p,q,r]=predict(model,rows[5].x)
  assert.ok(p>.7&&q<.3&&r>.7)
  assert.ok(evaluate(model,rows).brier.every(b=>b<.05))
})
test('seven-column baseline ignores all future columns during prediction and evaluation',()=>{
  const cheap=rows.map(({x,y})=>({x:x.slice(0,7),y})),net=fit(cheap)
  assert.equal(net.n,7)
  assert.deepEqual(evaluate(net,rows),evaluate(net,cheap))
  assert.deepEqual(predict(net,cheap[0].x),predict(net,[...cheap[0].x,99,Infinity]))
  const {brier}=evaluate(net,rows)
  assert.ok(brier[0]<.05)
  close(brier[1],.25);close(brier[2],.25)
})
test('finite estimate for a single observation, missing classes and large finite measurements',()=>{
  const net=fit([{x:[1,1e300],y:[1,0,0]}])
  const p=predict(net,[1,-1e300])
  close(p[0],.75);close(p[1],.25);close(p[2],.25)
  const flat=fit([{x:[1],y:[1,0,1]},{x:[1],y:[1,0,1]}])
  const q=predict(flat,[1])
  close(q[0],2.5/3);close(q[1],.5/3);close(q[2],2.5/3)
})
test('Brier, predictions and true frequencies are separate per-head means',()=>{
  const net=fit([{x:[1],y:[0,1,0]}])
  const a=evaluate(net,[{x:[1],y:[0,0,0]},{x:[1],y:[0,1,1]}])
  assert.equal(a.n,2)
  assert.deepEqual(a.frequency,[0,.5,.5])
  a.probability.forEach((v,i)=>close(v,[.25,.75,.25][i]))
  a.brier.forEach((v,i)=>close(v,[.0625,.3125,.3125][i]))
  assert.deepEqual(evaluate(net,[]),{n:0,brier:[0,0,0],probability:[0,0,0],frequency:[0,0,0]})
})
test('bad rows, truncated vectors and invalid labels fail explicitly',()=>{
  assert.throws(()=>fit([]))
  assert.throws(()=>fit([rows[0],{x:[1],y:[1,0,0]}]))
  assert.throws(()=>fit([{x:[1,NaN],y:[1,0,0]}]))
  assert.throws(()=>fit([{x:[0],y:[1,0,0]}]))
  const net=fit(rows.slice(0,8))
  assert.throws(()=>predict(net,[1,2]))
  assert.throws(()=>evaluate(net,[{x:rows[0].x,y:[0,2,0]}]))
})
test('standalone JS and serialized weights give the same probabilities',async()=>{
  const src=readFileSync(new URL('../scripts/mistvale-evolution-inlet-lance-osprey-risk.mjs',import.meta.url))
  const web=await import('data:text/javascript;base64,'+src.toString('base64'))
  const model=fit(rows)
  assert.deepEqual(web.predict(JSON.parse(JSON.stringify(model)),rows[3].x),predict(model,rows[3].x))
})
