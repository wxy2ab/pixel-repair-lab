import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home,book} from '../scripts/mistvale-evolution-duel-book.mjs'
import {path,readGames} from '../scripts/mistvale-evolution-duel-games.mjs'
import {duelVector,estimate,chooseDuel} from '../scripts/mistvale-evolution-duel-policy.mjs'
import {check} from '../scripts/mistvale-evolution-duel-eval.mjs'
import {schedule,ridge,searchVector,dir,frozen} from '../scripts/mistvale-evolution-duel-fit.mjs'
const ready=existsSync(join(home,'train','offers.json.gz'))
const skip=!ready||!existsSync(join(dir,'summary.json'))
const denied=()=>assert.fail('unobserved information read')
test('regularized paired fit handles flat columns and abstention',()=>{
  const y=[-1,0,1]
  const w=ridge(y.map(v=>({x:[1,1,v],weight:1,y:v})),2)
  assert.deepEqual(w,[0,0,.5])
  assert.throws(()=>estimate(w,[1,2]))
  assert.throws(()=>estimate(w,[1,0,NaN]))
  assert.deepEqual(chooseDuel({},null),{arm:'keep'})
  assert.equal(schedule({},null),null)
})
test('live features ignore the parent outcome, future actions, identifiers and order',{skip},()=>{
  const {model}=frozen(),{rows}=book('train')
  const run=runInNewContext('(()=>{'+[duelVector,estimate,chooseDuel].join('\n')+';return chooseDuel})()')
  let tested=0
  for(const t of rows){
    const e=t.events[0]
    if(!e)continue
    const sanitized={...e,get point(){return denied()},get outcome(){return denied()},
      get alternatives(){return denied()},get original(){return denied()}}
    const v=duelVector(sanitized)
    assert.equal(v.length,102)
    const result=chooseDuel(model.gate,e)
    assert.deepEqual(structuredClone(run(model.gate,sanitized)),result)
    const altered=structuredClone(e)
    altered.features.kill=NaN
    assert.throws(()=>duelVector(altered))
    tested++
  }
  assert.equal(tested,195)
})
test('offline insertion observes only the historical loss and preselected order',{skip},()=>{
  const {strategy}=frozen(),{rows}=book('test')
  for(const t of rows.filter(t=>!t.original.win&&t.events.length)){
    const e=t.events[0],order=['hire','growth']
    const v=searchVector(e,t.original,order)
    assert.equal(v.length,strategy.weights.matrix0.length)
    const p=schedule(strategy,e,t.original,order)
    const guarded={...e,get outcomes(){return denied()},get actions(){return denied()}}
    assert.equal(schedule(strategy,guarded,t.original,order),p)
    assert.ok(p===null||p==='matrix0'||p==='matrix1')
  }
})
test('progressive decisions never train on a map currently being decided',{skip},()=>{
  const {summary}=frozen(),{rows}=readGames('train')
  let prev=digest(read(join(dir,'plan.json')))
  const used=new Set()
  for(let j=12;j<24;j++){
    const checkpoint=read(join(dir,'before-'+j+'.json'))
    const block=read(join(dir,'through-'+j+'.json'))
    assert.equal(checkpoint.prev,prev)
    assert.equal(checkpoint.terrains.length,3*j)
    assert.equal(block.before,digest(checkpoint))
    assert.equal(block.rows.length,9)
    for(const r of block.rows){
      assert.ok(!checkpoint.terrains.includes(r.terrain))
      assert.ok(!used.has(r.id))
      used.add(r.id)
      const t=rows.find(s=>s.id===r.id)
      if(t)for(const k of ['matrix','reset'])assert.equal(t[k].hash,r.live[k].hash)
      if(r.methods)assert.equal(r.methods.active.pick,r.methods[block.active.search].pick)
      assert.deepEqual(r.live.active,r.live[block.active.live])
    }
    prev=digest(block)
  }
  assert.equal(used.size,108)
  assert.equal(summary.prev,prev)
})
test('a changed control prefix or an inconsistent logged choice fails independent validation',{skip},()=>{
  const {model}=frozen(),{b}=path('train'),r=b.rows.find(r=>r.events[0])
  const {point,board,...rest}=r.events[0]
  const e={...rest,board}
  const fake={hash:'bad',terrain:'x',combat:0,trace:[]}
  assert.throws(()=>check({...fake,events:[]},fake,r.seat,model.gate))
  const gate={...model.gate,matrix:model.gate.matrix.map(()=>0),reset:model.gate.reset.map(()=>0),
    threshold:0,prior:0,margin:0}
  assert.equal(chooseDuel(gate,e).arm,'keep')
  gate.matrix[0]=1
  assert.equal(chooseDuel(gate,e).arm,'matrix')
  gate.replan=true;gate.reset[0]=2
  assert.equal(chooseDuel(gate,e).arm,'reset')
})
