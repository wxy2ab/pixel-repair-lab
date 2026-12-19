// Active labels for a one-edit player. A second, separate set of original
// winners is a stress test, never an unweighted vote in the value estimator.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {counts,fit,draws,feedback} from './mistvale-evolution-ledger-river-learn.mjs'
import {assemble,candidates,token,versions} from './mistvale-evolution-ledger-river-policy.mjs'
import {bank,select,verdict} from './mistvale-evolution-ledger-river-distinct.mjs'
import {label} from './mistvale-evolution-ledger-river-play.mjs'

const count=(rows,p)=>rows.filter(p).length
const ordered=(rows,tag)=>rows.toSorted((a,b)=>digest([tag,a.seed]).localeCompare(digest([tag,b.seed])))
export const scopeKey=rows=>digest(rows.map(t=>[t.id,t.input,t.nodes]))
const signedChoices=(xs,k)=>digest(xs.map(t=>[t.id,token(t.events[k])]))
const orderOf=(row,k)=>token(row.events[k])

// Outcomes from candidate branches are deliberately absent. Exclude
// identical selectors before requesting an additional experiment.
export function additions(rows,ranking,known,stalled){
  const have=new Set(known.map(t=>signedChoices(rows,t.k)))
  have.add(signedChoices(rows,'base'))
  const groups=new Map()
  for(const t of ranking){
    const k=t.k,signature=signedChoices(rows,k)
    if(have.has(signature))continue
    const active=rows.filter(r=>r.events[k])
    const novel=active.filter(r=>!known.some(x=>orderOf(r,x.k)===orderOf(r,k)&&
      x.groups.some(g=>g.ids.includes(r.id))))
    const wins=count(novel,r=>r.base.win),others=novel.length-wins
    if(!wins||!others)continue
    // Prefer a population with both outcomes, especially an undermeasured
    // chance to break previous winners. Equal behavior gets a single slot.
    const spread=new Set(active.map(r=>r.events[k].round<=6)).size
    const value=(Math.min(3,wins)+Math.min(2,others)+.4*spread)/(1+t.wins/(stalled?3:6))
    const record={k,signature,active:active.length,wins,others,value}
    if(!groups.has(signature)||groups.get(signature).value<value)groups.set(signature,record)
  }
  return [...groups.values()].sort((x,y)=>y.value-x.value||x.k.localeCompare(y.k))
}
export function design(rows,forecast,{assigned:saved,stalled=false}={}){
  const assignments={},experiments={},requests=[],stress=[]
  const order=rows.toSorted((a,b)=>a.id.localeCompare(b.id))
  for(const n of counts){
    const xs=order.filter(r=>r.sides===n)
    assert.ok(xs.length)
    const route=forecast.routes[n]
    const fixed=[...new Set([route,'draft'])].filter(k=>k!=='base')
    const entries=structuredClone(saved?.[n]??[])
    for(const k of fixed){
      const recorded=entries.find(x=>x.k===k)
      if(recorded)assert.ok(recorded.full)
      else entries.push({k,full:true,groups:draws(xs,k,true)})
    }
    // Keep the original cohort ordering for draw validation. The sorted
    // copy is only used to fingerprint behavior and rank future probes.
    const cohort=rows.filter(r=>r.sides===n)
    for(const entry of entries){
      const expected=draws(cohort,entry.k,entry.full)
      if(saved)assert.deepEqual(entry.groups,expected)
      entry.groups=expected
    }
    const choices=additions(xs,forecast.ranking[n],entries,stalled)
    const k=choices[0]?.k
    if(k)entries.push({k,full:false,groups:draws(cohort,k)})
    for(const a of entries)for(const cell of a.groups)for(const id of cell.ids)
      requests.push({id,k:a.k,weights:a.k===route?forecast.weights:versions[a.k]})
    // Disjoint from all requested trigger labels at this root, including
    // exact aliases, and deterministic before any extra games are played.
    const vacancy=[]
    for(const arm of entries.filter(t=>!t.full)){
      for(const r of xs.filter(t=>t.base.win&&t.events[arm.k])){
        if(requests.some(t=>t.id===r.id&&orderOf(r,t.k)===orderOf(r,arm.k)))continue
        vacancy.push({id:r.id,seed:r.seed,k:arm.k,n})
      }
    }
    const used=new Set()
    for(const item of ordered(vacancy,'toll/stress')){
      if(used.has(item.id))continue
      if(used.size===(stalled?2:1))break
      used.add(item.id)
      stress.push(item)
      requests.push({id:item.id,k:item.k,weights:versions[item.k]})
    }
    assert.equal(new Set(entries.map(t=>t.k)).size,entries.length)
    assignments[n]=entries
    experiments[n]={selected:k??null,choices}
  }
  return {assigned:assignments,requests,stress,experiments}
}
export function testWinners(rows,stress){
  return stress.map(({id,k,n})=>{
    const r=rows.find(x=>x.id===id),t=label(r,k)
    assert.ok(r.sides===n&&r.base.win&&r.events[k]&&t)
    return {id,k,n,broken:!t.win,timeout:t.timeout,changed:r.base.hash!==t.hash,trace:t.hash}
  })
}
export function diagnose(forecast,result,checks,previous){
  const s=result.all.learned
  const successful=s.reason==='positive-training-signal'
  const stagnant=successful?0:previous+1
  const retired=feedback(forecast,result)
  for(const x of checks)if(x.broken&&!retired.some(t=>t.k===x.k&&t.n===x.n)){
    retired.push({n:x.n,k:x.k,stage:forecast.stage,until:forecast.stage+1,reason:'broke-stress-winner'})
  }
  return {stagnant,retired,successful,reason:s.reason,stress:checks.length,broken:count(checks,t=>t.broken)}
}
function profileAllowed(a,stage,n,retired,stagnant){
  // Increased support is required after repeated regressions. A historical
  // positive alone cannot put an unobserved arm back in the active slot.
  return a.reason==='eligible'&&a.wins>=(stagnant>=2?2:1)&&
    (stagnant<2||a.frames.some(f=>f.stage===stage-1&&f.cells.length))&&
    !retired.some(r=>r.k===a.k&&r.n===n&&r.until>=stage)
}
export function decide({history,retired,contexts,controls,forecast,result,stagnant}){
  const prior=fit(history,retired),stage=prior.stage
  const rows=history.flatMap(t=>t.rows)
  const records={rows,contexts,key:scopeKey(rows)}
  const anchors=Object.keys(controls)
  assert.equal(anchors[0],'base')
  const routes={},bySide={}
  for(const n of counts){
    const data=bank(records,{...controls,...versions},n)
    const ranked=prior.ranking[n],ok=a=>profileAllowed(a,stage,n,retired,stagnant)
    const eligible=ranked.filter(ok).map(t=>t.k)
    const audit=select(data,anchors,eligible)
    const used=forecast.routes[n]
    const keep=eligible.includes(used)&&result.bySide[n].learned.reason==='positive-training-signal'
    routes[n]=keep?used:audit.accepted[0]??'base'
    bySide[n]={eligible,active:routes[n],action:keep?'retain':routes[n]==='base'?'fallback':'challenge',
      anchors:audit.controls,queue:audit.queue}
    for(const k of eligible)assert.ok(candidates.includes(k))
  }
  const weights=assemble(routes,stage)
  const b=bank(records,{...controls,proposed:weights})
  const review=verdict(b,'proposed',anchors)
  // Staying with a good control is allowed; a changed combination must
  // show a command witness against every old control, including aliases.
  if(review.status!=='new')for(const n of counts)if(bySide[n].action==='challenge'){
    routes[n]='base'
    Object.assign(bySide[n],{action:'unconfirmed',active:'base'})
  }
  const final=assemble(routes,stage)
  const certificate=verdict(bank(records,{...controls,proposed:final}),'proposed',anchors)
  const novel=certificate.status==='new'&&counts.some(n=>bySide[n].action==='challenge')
  return {next:{stage,ranking:prior.ranking,routes,weights:final},evidence:{
    unrestricted:prior.routes,bySide,review,certificate,novel,stagnant}}
}
