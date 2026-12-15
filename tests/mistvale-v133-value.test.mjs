import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v131-runtime.mjs'

const prior={turn:M.v131Turn,model:M.v131Model,weights:structuredClone(M.v131Weights)}
await import('../scripts/mistvale-v133-runtime.mjs')
const model=M.v133Model
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)
const only=(feature,scale=1)=>model.weights.value.map((_,i)=>i===feature?scale:0)
const bias=b=>model.response.map((_,i)=>i===0?b:0)
const fogAt=({w,h},{x,y})=>['0'.repeat(y*w+x)+'1'+'0'.repeat(w*h-y*w-x-1)]

// Same narrow crossing as the V13.2 tests, with a capturable village on
// the near bank when the infantry has already reached the firing line.
function bridge(t,contact=false){
  t.mock.method(M,'scenarioMap',s=>s.board)
  const w=11,h=7,tiles=Array.from({length:h},(_,y)=>y===3?'.....b.....':
    y===2?(contact?'.....mv....':'.....mh....'):'.....m.....')
  return {board:{w,h,tiles,loot:[],layers:[{w,h,tiles}],rules:{victory:'leaders'},limit:32},
    phase:'playing',round:10,side:0,villages:{},gold:[40,40],rng:61,taken:[],opened:true,units:[
      {id:1,type:'leader',hp:45,x:10,y:3,z:0,side:0},
      {id:2,type:'infantry',hp:30,x:contact?6:1,y:3,z:0,side:1},
      {id:3,type:'archer',hp:28,x:9,y:2,z:0,side:0,mp:4,xp:0},
      {id:4,type:'archer',hp:28,x:9,y:4,z:0,side:0,mp:4,xp:0},
      {id:5,type:'infantry',hp:34,x:8,y:5,z:0,side:0,mp:5,xp:0}
    ]}
}

test('A higher probability of changing targets shifts credit to the second firing line',t=>{
  const s=bridge(t,true),before=structuredClone(s)
  const [row]=M.v133Raw(s),copy=structuredClone(row)
  assert.equal(row.id,2)
  assert.ok(row.a[0]>0&&row.b[0]>0)
  const features=M.v133Features(row)
  assert.equal(features.length,model.weights.value.length)
  assert.ok(features.every(Number.isFinite))
  close(M.v133Estimate(row),features.reduce((n,v,i)=>n+v*model.weights.value[i],0))
  close(M.v133Potential(s),M.v133Estimate(row))

  // Vary only the response intercept on exactly the same visible position.
  const stay=bias(-4),switchTarget=bias(4)
  const direct=only(1),alternate=only(1+row.a.length)
  assert.ok(M.v133Estimate(row,direct,stay)>M.v133Estimate(row,direct,switchTarget))
  assert.ok(M.v133Estimate(row,alternate,stay)<M.v133Estimate(row,alternate,switchTarget))
  const score=response=>M.v133Potential(s,{response})
  assert.notEqual(score(stay),score(switchTarget))
  close(score(stay),M.v133Estimate(row,model.weights.value,stay))
  assert.deepEqual(row,copy)
  assert.deepEqual(s,before)
})

test('Fog hides contacts and the selection cutoff cannot award an imaginary kill',t=>{
  const s=bridge(t,true)
  const hidden={...s.units[1],id:6,x:7,y:4}
  s.units.push(hidden)
  s.fog=fogAt(s.board,hidden)
  const known=M.v133Raw(s)
  assert.deepEqual(known.map(r=>r.id),[2])
  hidden.hp=1
  s.rng=555
  s.gold[1]=1000
  assert.deepEqual(M.v133Raw(s),known)
  close(M.v133Potential(s),M.v133Estimate(known[0]))
  s.fog=['0'.repeat(s.board.w*s.board.h)]
  const both=M.v133Raw(s)
  assert.equal(both.length,2)
  const [first]=M.v133Raw(s,1)
  close(M.v133Potential(s,{limit:1}),M.v133Estimate(first))
  close(M.v133Potential(s),both.reduce((n,row)=>n+M.v133Estimate(row),0))
  const [a,b]=both
  const changed={...a,a:[a.a[0]+1,...a.a.slice(1)]}
  const fire={...model,weights:{value:only(1)}}
  close(M.v133Delta([a],[b],fire),0)
  close(M.v133Delta([a,b],[changed],fire),M.v133Estimate(changed,fire.weights.value)-M.v133Estimate(a,fire.weights.value))
  close(M.v133Delta([changed],[b,a],fire),-M.v133Delta([a,b],[changed],fire))
  for(const inactive of [{side:1},{round:s.board.limit},{phase:'won'}]){
    assert.deepEqual(M.v133Raw({...s,...inactive}),[])
    assert.equal(M.v133Potential({...s,...inactive}),0)
  }
})

test('A redirected archer can still execute the original attack after taking a village',t=>{
  const s=bridge(t,true),before=structuredClone(s)
  const order={kind:'move',id:3,x:7,y:0,z:0},original=structuredClone(s)
  assert.ok(M.act(original,order))
  const shot={kind:'attack',id:3,target:2,attack:0}
  assert.ok(M.preview(original,shot.id,shot.target,shot.attack))
  const foggy={...s,fog:fogAt(s.board,s.units[1])}
  assert.equal(M.v133Potential(foggy),0)
  assert.equal(M.v133Lane(foggy,order,model,true),undefined)
  const forecast=b=>M.v133Lane(s,order,{...model,response:bias(b)},true)?.q
  assert.notEqual(forecast(-4),forecast(4))
  const plan=M.v133Lane(s,order,model,true)
  assert.ok(plan&&Number.isFinite(plan.q))
  const [move]=plan.moves
  assert.equal(move.id,order.id)
  assert.ok(M.distance(move,order)>0)
  assert.equal(M.v133Lane(s,move,model,true),undefined)
  assert.equal(M.v133Stage(s,model,true),undefined)
  assert.deepEqual(s,before)
  assert.ok(M.act(s,move).some(e=>e.kind==='capture'))
  assert.ok(M.act(s,shot).some(e=>e.kind==='strike'&&e.id===shot.id&&e.target===shot.target))
})

test('A supported reserve can stage before contact without spending a real action',t=>{
  const s=bridge(t)
  Object.assign(s.units[3],{mp:0,acted:true})
  const saved=structuredClone(s)
  assert.equal(M.v13Search.lanes(s,s).length,0)
  // Isolate the fire term so tuning the learned context does not change the fixture.
  const fire={...model,weights:{value:only(1,5)}}
  const plan=M.v133Stage(s,fire,true)
  assert.ok(plan&&plan.potential>0)
  assert.deepEqual(s,saved)
  const [move]=plan.moves
  assert.ok(s.units.some(u=>!u.side&&u.id!==move.id&&M.distance(u,move)<=M.stats(u).reach+1))
  assert.ok(M.act(s,move))
  close(plan.potential,M.v133Delta(M.v133Raw(saved),M.v133Raw(s),fire))
  saved.round=saved.board.limit
  assert.equal(M.v133Stage(saved,fire,true),undefined)
})

test('Consulting V13.3 leaves the V13.1 controller, weights and orders intact',()=>{
  assert.equal(M.v131Turn,prior.turn)
  assert.equal(M.v131Model,prior.model)
  const s=M.createExpedition({seed:1715407,size:3,mode:'war',sides:2,race:0,fog:'all',length:1})
  const saved=structuredClone(s)
  const original=M.v131Turn(s).next(s)
  assert.ok(M.v133Turn(s).next(s))
  assert.deepEqual(M.v131Turn(s).next(s),original)
  assert.deepEqual(M.v131Weights,prior.weights)
  assert.deepEqual(s,saved)
})
