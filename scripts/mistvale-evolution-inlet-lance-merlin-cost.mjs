// SEARCH-only augmentation of sealed movement rows. Future actions supply
// labels here, never inputs to the browser encoder.
import assert from 'node:assert/strict'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {frame,measure,prior,same} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {extras} from './mistvale-evolution-inlet-lance-merlin-cost-view.mjs'

// JSON serializes rounded negative zero as 0. Preserve strict comparisons
// for everything else, including the complete ordered feature vector.
export function archived(x){
  if(!x.every(Number.isFinite))throw Error('Invalid movement feature')
  return x.map(t=>t===0?0:t)
}

export function continuation(trace,offset){
  const [seat,round,a]=trace[offset]
  assert.ok(a.kind==='move'&&a.id>0)
  let repeat=0,stationary=0,fire=0
  for(let i=offset+1;i<trace.length;i++){
    const [k,r,q]=trace[i]
    if(k!==seat||r!==round)break
    if(q.id!==a.id)continue
    if(q.kind==='move')repeat=1
    if(q.kind==='attack'&&q.target>0){
      fire=1
      if(!repeat)stationary=1
    }
  }
  return {repeat,stationary,fire}
}

export function extractCosts({M,mask},m,ref,rows){
  const {data}=ref,history=new Map(),result=[]
  assert.deepEqual([data.terrain,m.players],[m.terrain,m.config.sides])
  const listen=(k,r,a,start)=>r<=20&&(start||a.kind==='move')
  replay(M,mask,m,data,listen,(v,a,offset,k,r)=>{
    let h=history.get(k)
    if(h?.r!==r){
      h={r,old:h?.r===r-1?h.now:new Map(),now:prior(M,v)}
      history.set(k,h)
    }
    if(a.kind!=='move'||a.z)return
    const board=frame(M,v,h.old),unit=board?.us.find(t=>t.u.id===a.id)
    if(!unit)return
    const t=measure(board,unit,a)
    if(!t)return
    const row=rows[result.length]
    assert.ok(row,'Missing movement row at '+offset)
    assert.deepEqual([row.offset,row.k,row.r,row.rule,row.near,row.x],
      [offset,k,r,+(t.one>0),+(t.immediate>0),archived(t.x)])
    const p=M.moves(v,a.id,false).find(p=>same(a,p))
    assert.ok(p,'Missing legal movement at '+offset)
    const extra=extras(M,v,unit.u,p)
    const {repeat,stationary,fire}=continuation(data.trace,offset)
    assert.equal(fire,row.y[1])
    assert.ok(stationary<=row.y[1])
    result.push({extra,repeat,stationary})
  })
  assert.equal(result.length,rows.length,'Unmatched movement rows')
  return result
}
