import assert from 'node:assert/strict'
import {better,update} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {names,dot,select} from './mistvale-evolution-inlet-lance-breakwater-watch-policy.mjs'
const entries=(keys,f)=>Object.fromEntries(keys.map(k=>[k,f(k)]))
const targets=['delta','safety','rescue','polish']
const candidates=['cautious','value','rescue']
const head=n=>{
  const w=Array(n).fill(0)
  return {w,C:w.map((_,i)=>w.map((_,j)=>i===j?1/(i?30:9):0)),count:0}
}
export function create(n){
  return {arms:entries(names,()=>entries(targets,()=>head(n))),
    credit:entries(candidates,()=>({gain:0,lost:0,time:0})),dry:0,steps:0}
}
export function exportModel(state){
  let best=0,pick='base'
  for(const [k,q] of Object.entries(state.credit)){
    const balance=q.gain-q.lost-.2*q.time-.5*Math.sqrt(q.gain+q.lost)
    if(balance>best){pick=k;best=balance}
  }
  const w=entries(names,k=>entries(['delta','safety'],t=>state.arms[k][t].w.slice()))
  return {pick,w}
}
export function decide(state,q){
  const model=exportModel(state)
  return {model,routes:select(model,q)}
}
// Caller has already paid for a parent. A missed lethal threat and a
// previous defeat are never facts in the live policy.
export function order(state,q,b){
  const name=b.win?'polish':'rescue',x=q.features,explore=state.dry>=4
  const scores=names.filter(k=>q.offers[k]).map(arm=>{
    const h=state.arms[arm][name]
    const radius=Math.sqrt(Math.max(0,dot(x,h.C.map(r=>dot(r,x)))))
    const gain=dot(h.w,x),save=dot(state.arms[arm].safety.w,x)
    return {arm,gain,radius,save,rank:gain+(b.win?0:.08*save)+(explore?.7:.1)*radius}
  })
  scores.sort((a,b)=>b.rank-a.rank)
  return {scores,explore,first:scores[0].arm}
}
export function train(state,q,routes,priority,results){
  const b=results.base,x=q.features
  const offered=names.filter(k=>q.offers[k])
  for(const k of ['base',...offered]){
    const y=results[k]
    assert.ok(typeof y?.win==='boolean'&&typeof y.alive==='boolean'&&typeof y.timeout==='boolean'&&y.actions>0)
  }
  assert.deepEqual(routes,select(exportModel(state),q))
  assert.deepEqual(priority,order(state,q,b))
  for(const k of candidates){
    const y=results[routes[k]],h=state.credit[k]
    h.gain+=+(!b.win&&y.win);h.lost+=+(b.win&&!y.win);h.time+=+y.timeout- +b.timeout
  }
  for(const k of offered){
    const y=results[k],h=state.arms[k]
    update(h.delta,x,+y.win- +b.win-.16*(+y.timeout- +b.timeout),1)
    update(h.safety,x,+y.alive- +b.alive,1)
    update(b.win?h.polish:h.rescue,x,+better(b,y),1)
  }
  state.dry=better(b,results[priority.first])?0:state.dry+1
  state.steps++
}
export function stats(rows){
  const play={},retry={}
  let attempts=0,offers=0
  for(const {routes,results,priority} of rows){
    const b=results.base
    if(priority){
      offers++
      attempts+=priority.scores.length
      for(const [k,a] of Object.entries({fixed:names.find(k=>results[k]),trained:priority.first})){
        const y=results[a],t=retry[k]??={rescue:0,polish:0,actions:0}
        t.rescue+=+(!b.win&&y.win);t.polish+=+(b.win&&better(b,y));t.actions+=y.actions
      }
    }
    for(const k of ['base',...names,...candidates,'auto']){
      const y=results[routes[k]??'base'],t=play[k]??={wins:0,gain:0,lost:0,timeout:0,saved:0,exposed:0}
      t.wins+=+y.win;t.gain+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.timeout+=+y.timeout
      t.saved+=+(!b.alive&&y.alive);t.exposed+=+(b.alive&&!y.alive)
    }
  }
  return {maps:rows.length,attempts,offers,play,retry}
}
