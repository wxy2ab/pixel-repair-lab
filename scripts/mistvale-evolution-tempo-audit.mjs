import assert from 'node:assert/strict'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {decide,families,point} from './mistvale-evolution-tempo-signals.mjs'

export function live(rows,model){
  const out={}
  for(const [family,arms] of Object.entries(families)){
    const tally={events:0,changed:0,base:0,wins:0,gained:0,lost:0,arms:{}}
    for(const {request:s,results} of rows){
      const offered=arms.filter(k=>s.options.includes(k))
      const k=offered.length&&decide(model.policy,family,point(s,offered[0]))
      if(k)assert.ok(offered.includes(k))
      const b=s.base,r=k?results[k]:b
      tally.events+=+(offered.length>0)
      tally.changed+=+(b.hash!==r.hash)
      if(k)tally.arms[k]=(tally.arms[k]??0)+1
      tally.base+=+b.win;tally.wins+=+r.win
      tally.gained+=+(!b.win&&r.win);tally.lost+=+(b.win&&!r.win)
    }
    out[family]=tally
  }
  return out
}
export function reach(rows,starts){
  const empty=new Set(starts.filter(t=>!t.covered).map(t=>t.map))
  const possible=rows.filter(({request:s,results})=>s.options.some(k=>better(s.base,results[k])))
  const maps=f=>new Set(possible.filter(f).map(t=>t.terrain)).size
  return {empty:empty.size,possible:maps(t=>empty.has(t.terrain)),base:rows.filter(t=>t.request.base.win).length,
    rescue:possible.filter(t=>!t.request.base.win).length,refine:possible.filter(t=>t.request.base.win).length}
}
export function audit(rows,starts,run){
  const byId=new Map(starts.map(t=>[t.s.id,t]))
  const labels=new Map(rows.map(t=>[t.request.id,t.results]))
  const best=new Map(),seen=new Set(),newMaps=new Set()
  let spent=0,completed=0,retries=0
  for(const e of run.log){
    const t=byId.get(e.id),s=t.s
    assert.equal(s.base.win,run.refine)
    assert.ok(s.options.includes(e.arm)&&!seen.has(e.id+'/'+e.arm))
    seen.add(e.id+'/'+e.arm)
    spent+=e.actions
    assert.ok(e.spent===spent&&e.actions>0&&spent<=run.budget)
    const y=labels.get(e.id)[e.arm]
    if(!e.result){assert.ok(spent===run.budget&&y.actions>e.actions);continue}
    assert.deepEqual(e.result,y)
    assert.equal(e.actions,y.actions)
    completed++
    retries+=Number(e.retry)
    const prior=best.get(e.id)?.result??s.base
    assert.equal(e.improved,better(prior,y))
    if(!e.improved)continue
    best.set(e.id,{id:e.id,arm:e.arm,base:s.base,result:y})
    if(!t.covered)newMaps.add(t.map)
  }
  assert.equal(run.spent,spent)
  assert.deepEqual(run.winners,[...best.values()])
  const sum=f=>run.refine?run.winners.reduce((n,t)=>n+f(t),0):0
  return {mode:run.mode,budget:run.budget,refine:run.refine,spent,completed,retries,
    maps:newMaps.size,improved:best.size,saved:sum(t=>t.base.rounds-t.result.rounds),
    lossesSaved:sum(t=>t.base.losses-t.result.losses)}
}
