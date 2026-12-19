// A season is one list of independent training roots. Full-route labels
// and randomized active-label samples use different inclusion weights.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {assess} from './mistvale-evolution-crossfire-river-cycle.mjs'
import {assemble,candidates,opening,token,versions} from './mistvale-evolution-ledger-river-policy.mjs'
import {label} from './mistvale-evolution-ledger-river-play.mjs'

export const counts=[2,3,4]
const round=v=>Number(v.toFixed(7))
const clip=v=>Math.max(-1,Math.min(1,v))
const total=a=>a.reduce((n,v)=>n+v,0)
const nonzero=(xs,p)=>xs.filter(p).length
export function bucket(row,k){
  const event=row.events[k]
  assert.ok(event)
  assert.ok(!row.base.win||!row.base.timeout)
  return (row.base.win?'won':row.base.timeout?'timeout':'lost')+'-'+(event.round<=opening?'opening':'later')
}
// Sort independently of labels and menus after the accepted edit. Sample
// before playing. Extra labels found through another arm don't get a vote.
export function draws(rows,k,full=false){
  const triggered=rows.filter(r=>r.events[k])
  return Array.from(Map.groupBy(triggered,r=>bucket(r,k)),([cell,xs])=>{
    const keyed=xs.map(r=>[digest(['ledger-river/order',r.seed]),r.id]).sort((a,b)=>a[0].localeCompare(b[0]))
    const ids=keyed.slice(0,full?xs.length:1).map(z=>z[1])
    return {cell,total:xs.length,ids}
  })
}
export function warm({rows,summary}){
  return {stage:36,rows,assigned:Object.fromEntries(counts.map(n=>[n,summary.families.map(k=>({
    k,full:true,groups:draws(rows.filter(t=>t.sides===n),k,true)
  }))]))}
}
function cellsFor(batch,n,k){
  const request=batch.assigned[n].find(t=>t.k===k)
  if(!request)return null
  const roots=batch.rows.filter(r=>r.sides===n)
  assert.deepEqual(request.groups,draws(roots,k,request.full))
  const cells=request.groups.map(g=>{
    const xs=g.ids.map(id=>{
      const r=roots.find(t=>t.id===id),x=label(r,k)
      assert.ok(x,'A missing counterfactual cannot be scored as unchanged')
      return {win:r.base.win,pick:x.win,extra:Number(x.timeout)-Number(r.base.timeout),
        score:clip(x.score-r.base.score),different:r.base.hash!==x.hash}
    })
    const rescued=nonzero(xs,t=>!t.win&&t.pick)
    const lost=nonzero(xs,t=>t.win&&!t.pick)
    return {cell:g.cell,n:g.total,measured:xs.length,changed:nonzero(xs,t=>t.different),
      rescued,lost,flat:xs.length-rescued-lost,extra:total(xs.map(t=>t.extra)),score:total(xs.map(t=>t.score))}
  })
  return {stage:batch.stage,n:roots.length,cells}
}
export function estimate(history,n,k){
  const frames=history.map(b=>cellsFor(b,n,k)).filter(Boolean)
  let denominator=0,gain=0,harm=0,timeout=0,score=0,measured=0,changes=0,wins=0,exposed=0,late=0
  for(const f of frames){
    const age=history.at(-1).stage-f.stage
    const discount=.82**age
    denominator+=discount*f.n
    for(const g of f.cells){
      const w=discount*g.n/g.measured
      gain+=w*g.rescued;harm+=w*g.lost;timeout+=w*g.extra;score+=w*g.score
      measured+=g.measured;changes+=g.changed;exposed+=g.n
      if(g.cell.startsWith('won-'))wins+=g.measured
      if(g.cell.endsWith('-later'))late+=g.measured
    }
  }
  const net=round(gain-harm),merit=round((gain-1.4*harm-.5*Math.max(0,timeout)+.07*score)/(denominator+8))
  const support=measured>=4&&changes>=2&&wins>=1&&measured>wins
  const reason=!support?'coverage':net<=0?'net':timeout>1e-8?'timeout':merit<=0||score<=0?'score':'eligible'
  return {k,frames,exposed,measured,wins,late,changes,gain:round(gain),harm:round(harm),
    net,extra:round(timeout),score:round(score),merit,reason}
}
export function fit(history,retired=[]){
  assert.ok(history.length)
  let i=36
  const seeds=new Set(),terrain=new Set()
  for(const b of history){
    assert.equal(b.stage,i++)
    for(const t of b.rows){
      assert.ok(Number.isSafeInteger(t.seed)&&t.seed>0&&t.seed<0x80000000)
      assert.ok(!seeds.has(t.seed)&&!terrain.has(t.terrain))
      assert.ok(t.stage===b.stage||b.stage===36&&t.stage===35)
      seeds.add(t.seed);terrain.add(t.terrain)
    }
  }
  const ranking={},routes={},stage=history.at(-1).stage+1
  for(const n of counts){
    const ranked=candidates.map(k=>estimate(history,n,k)).sort((a,b)=>b.merit-a.merit||b.changes-a.changes)
    const allowed=t=>t.reason==='eligible'&&!retired.some(z=>z.n===n&&z.k===t.k&&z.until>=stage)
    routes[n]=ranked.find(allowed)?.k??'base'
    ranking[n]=ranked
  }
  return {stage,ranking,routes,weights:assemble(routes,stage)}
}
// The active sampler requests a distinct, under-observed family. A prior
// complete-path label covers the exact same accepted option, no other turn.
export function schedule(rows,model){
  const assigned={},requests=[],probes={}
  for(const n of counts){
    const xs=rows.filter(t=>t.sides===n)
    assert.ok(xs.length)
    const route=model.routes[n],fixed=[...new Set([route,'draft'])].filter(k=>k!=='base')
    const pool=model.ranking[n].filter(a=>!fixed.includes(a.k)).map(a=>{
      const fresh=xs.filter(r=>r.events[a.k]&&!fixed.some(k=>token(r.events[k])===token(r.events[a.k])))
      const distinct=new Set(fresh.map(r=>bucket(r,a.k))).size
      const merit=round((distinct+fresh.length/xs.length)/(1+a.measured/3))
      return {k:a.k,distinct,fresh:fresh.length,merit}
    }).filter(t=>t.fresh).sort((a,b)=>b.merit-a.merit||b.fresh-a.fresh)
    probes[n]=pool
    const more=pool.length?[pool[0].k]:[]
    const keys=fixed.concat(more)
    assigned[n]=keys.map(k=>{
      const full=fixed.includes(k),groups=draws(xs,k,full)
      for(const g of groups)for(const id of g.ids)requests.push({id,k,weights:k===route?model.weights:versions[k]})
      return {k,full,groups}
    })
  }
  return {assigned,requests,probes}
}
export function compare(rows,routes){
  const games=rows.map(r=>{
    const candidate=label(r,routes[r.sides]),old=label(r,'draft')
    assert.ok(candidate&&old)
    return {stage:r.stage,id:r.id,seed:r.seed,seat:r.seat,sides:r.sides,base:r.base,old,candidate}
  })
  const measures=xs=>({
    repeated:assess(xs.map(t=>({...t,candidate:t.old}))),
    learned:assess(xs),
    vsRepeated:assess(xs.map(t=>({...t,base:t.old})))
  })
  return {games,all:measures(games),bySide:Object.fromEntries(counts.map(n=>[n,measures(games.filter(t=>t.sides===n))]))}
}
export function feedback(model,result){
  const retire=[]
  for(const n of counts){
    const k=model.routes[n],t=result.bySide[n].learned
    if(k==='base')continue
    if(t.net<0||t.extraTimeouts>0||t.slow||!t.changed)
      retire.push({k,n,reason:t.reason,stage:model.stage,until:model.stage+1})
  }
  return retire
}
