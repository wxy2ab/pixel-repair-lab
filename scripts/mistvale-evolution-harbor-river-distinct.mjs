// Identity is for one deterministic game, not an embargo on a policy.
// For V13.13 ignore only the stage counter and note. Preserve schema,
// head thresholds, tree order, programs, runtime, game, seat and rivals.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'

function exact(v){
  if(v===null||typeof v==='string'||typeof v==='boolean')return
  if(typeof v==='number'){
    assert.ok(Number.isFinite(v)&&!Object.is(v,-0),'Invalid numeric context')
    return
  }
  assert.ok(v&&typeof v==='object'&&(Object.getPrototypeOf(v)===Object.prototype||Array.isArray(v)),
    'Expected an explicit serializable input')
  assert.equal(Object.getOwnPropertySymbols(v).length,0)
  if(Array.isArray(v))assert.equal(Object.keys(v).length,v.length)
  else assert.equal(Object.getOwnPropertyNames(v).length,Object.keys(v).length)
  for(const t of Object.values(v))exact(t)
}

export function effective(model){
  exact(model)
  assert.ok(model?.schema===1&&model.heads&&typeof model.heads==='object')
  const {stage,note,...weights}=model
  return weights
}
export function simulationKey(input){
  exact(input)
  const {engine,driver,config,terrain,combat,seat,opponents,model}=input
  for(const key of [engine,driver,terrain])assert.match(key,/^[0-9a-f]{64}$/)
  assert.ok(Number.isInteger(seat)&&seat>=0&&seat<config.sides&&[2,3,4].includes(config.sides))
  assert.ok(Number.isSafeInteger(config.seed)&&config.seed>0&&combat===(combat>>>0))
  assert.ok(Array.isArray(opponents)&&opponents.length===config.sides-1)
  for(const x of opponents)assert.match(x,/^[0-9a-f]{64}$/)
  return digest({...input,model:effective(model)})
}

// The caller supplies receipts from a checked archive, with the original
// inputs reconstructed from that archive. Validate content and signature
// before reusing one. Every requested evaluation retains its own mapping.
export function receipt(input,evidence){
  exact(evidence)
  const key=simulationKey(input)
  assert.match(evidence.link,/^[0-9a-f]{64}$/)
  return {input,evidence,seal:digest([key,evidence])}
}
export function distinct(requests,confirmed=[]){
  const seen=new Map(),names=new Set(),queue=[],labels=[]
  for(const t of confirmed){
    const {seal}=receipt(t.input,t.evidence)
    assert.equal(seal,t.seal,'Stale receipt')
    const key=simulationKey(t.input)
    if(seen.has(key))assert.deepEqual(t.evidence,seen.get(key).evidence,'Conflicting evidence')
    seen.set(key,{evidence:t.evidence})
  }
  for(const {id,input} of requests){
    assert.ok(typeof id==='string'&&id&&!names.has(id),'Repeated request id')
    names.add(id)
    const key=simulationKey(input)
    if(!seen.has(key)){
      seen.set(key,{job:queue.length})
      queue.push({id,key,input})
    }
    labels.push({id,key,...seen.get(key)})
  }
  return {queue,labels}
}
