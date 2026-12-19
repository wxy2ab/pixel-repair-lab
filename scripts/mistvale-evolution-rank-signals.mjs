// Predict the outcome of an edit from an earlier, already completed loss.
// Only decisions *suggested on that reference path* enter the predictor.
// A candidate's own events, length, round of death etc. are never inputs.
import assert from 'node:assert/strict'
import {elect} from './mistvale-evolution-relay-policy.mjs'
import {at} from './mistvale-evolution-relay-focus.mjs'

const clamp=x=>Math.max(-1,Math.min(1,x))
export function signals(program,reference,config){
  const f={bias:1},n=reference.events.length
  function add(k,v=1){f[k]=(f[k]??0)+v}
  const active=new Set(),changes=new Set()
  let edits=0,first=0,flip=0,alternate=0,before=0,axis=0,shared=0
  for(const [i,e] of reference.events.entries()){
    const choice=elect(program,e)
    if(choice!==e.ballots.shared)shared++
    if(choice!==e.choice){
      if(!flip){
        first=i/Math.max(1,n)
        add('first-'+e.mode,.55)
        add('first-'+e.role,.55)
      }
      flip++
      changes.add(e.mode+'.'+e.role)
      if(choice&&e.choice)alternate++
    }
    if(!choice)continue
    edits++
    const key=e.mode+'.'+e.role
    const style=at(program,key)
    if(e.mode==='opening')before++
    if(e.role==='axis')axis++
    if(!active.has(key)){
      active.add(key)
      add('where-'+key,.32)
      add('expert-'+style+'-'+e.role,.27)
      add('role-'+e.role,.27)
      add('mode-'+e.mode,.16)
    }
  }
  const scale=Math.max(1,n)
  add('any',Number(!!edits))
  add('flip',Math.sqrt(flip/scale))
  add('edits',Math.sqrt(edits/scale))
  add('shared',Math.sqrt(shared/scale))
  add('opening',before/Math.max(1,edits))
  add('axis',axis/Math.max(1,edits))
  add('alternate',alternate/Math.max(1,flip))
  add('late',first)
  add('magnitude',clamp(Math.log2(1+edits)/7))
  add('scope',Math.sqrt(active.size/20))
  add('affected',Math.sqrt(changes.size/20))
  add('default-'+program.base,.65)
  // Rules are known before the first order. No map/seat IDs or seeds.
  const mode=config.mode==='city'?'city':'war'
  for(const [k,v] of Object.entries(f)){
    if(k==='bias'||!v)continue
    add(mode+'/'+k,.32*v)
    add(config.sides+'/'+k,.24*v)
  }
  return f
}
export function examples(groups,exclude){
  const out=[]
  for(const [group,set] of Object.entries(groups)){
    if(group===exclude)continue
    for(const {row,config} of set){
      if(row.length<2||row[0].win||!row[0].events.length)continue
      const known=new Set([row[0].hash]),observations=[]
      // One board cannot train the model more heavily by receiving more
      // rollouts. Ignore all post-win refinements and duplicate trajectories.
      for(const t of row.slice(1)){
        if(!t.duplicate&&!known.has(t.hash)){
          known.add(t.hash)
          observations.push({x:signals(t.program,row[0],config),y:+t.win})
        }
        if(t.win)break
      }
      for(const r of observations)out.push({...r,weight:1/observations.length})
    }
  }
  return out
}
export function score(model,x){
  let v=0
  for(const k in x)v+=x[k]*(model.weights[k]??0)
  return v
}
// Fixed small-data regularization and iteration budget. Both classes get
// equal weight, so this score is for ordering only, not a win probability.
export function fit(rows){
  const totals=[0,0]
  for(const {weight,y} of rows)totals[y]+=weight
  assert.ok(totals.every(n=>n>0),'Need examples of both outcomes')
  const weights={},model={weights,totals,games:rows.length,positives:rows.filter(r=>r.y).length}
  for(let step=0;step<120;step++){
    const grad={}
    for(const {x,y,weight} of rows){
      const diff=(y-1/(1+Math.exp(-score(model,x))))*.5*weight/totals[y]
      for(const k in x)grad[k]=(grad[k]??0)+diff*x[k]
    }
    for(const k in grad){
      const old=weights[k]??0
      weights[k]=old+.27*(grad[k]-(k==='bias'?0:.075)*old)
    }
  }
  return model
}
export function choose(model,entry){
  const {moves,row,config}=entry
  let best=-Infinity,chosen
  for(const [j,m] of moves.entries()){
    const x=signals(m.program,row[0],config)
    // Ties are broken by the host rank. Do not propose a return to an
    // all-natural path when an actual edit is available.
    const value=score(model,x)-(x.any?0:100)
    if(value>best){
      best=value
      chosen={index:j,value,features:x}
    }
  }
  assert.ok(chosen&&Number.isFinite(best))
  return chosen
}
