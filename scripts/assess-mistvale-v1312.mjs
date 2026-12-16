// Score unadjusted outcomes. The paired improvement per opportunity treats
// no assist as the original strike. Never pool the diagnostic and fresh sets.
import assert from 'node:assert/strict'
import {M} from './mistvale-v1312-runtime.mjs'
import {mean,sum,round,dataset,choice} from './fit-mistvale-v1311.mjs'
import {rng} from './mistvale-v138-maps.mjs'
const delta=(r,key)=>mean(r.r.results,v=>v[key])-mean(r.base.results,v=>v[key])
export function ci(maps,rows){
  const rand=rng(['v1312-ci',maps.length]),idx=Object.groupBy(rows,r=>r.map)
  const groups=maps.map(k=>({v:sum(idx[k]??[],r=>r.raw),n:idx[k]?.length??0}))
  const samples=[]
  for(let i=0;i<4000;i++){
    let v=0,n=0
    for(let j=0;j<maps.length;j++){
      const g=rand.pick(groups)
      v+=g.v;n+=g.n
    }
    if(n)samples.push(v/n)
  }
  if(samples.length<3900)return null
  samples.sort((a,b)=>a-b)
  return [.025,.975].map(k=>round(samples[Math.floor(k*samples.length)]))
}
function stats(rows,maps){
  const avg=f=>round(mean(rows,f))
  const shifts={}
  for(const key of ['hit','taken','lost','kills','spent','dealt','back','impact','counter','attacks','orders'])
    if(rows[0]?.r.results[0][key]!=null)shifts[key]=avg(r=>delta(r,key))
  const ordered=rows.map(r=>r.raw).sort((a,b)=>a-b)
  const median=rows.length?round((ordered[Math.floor((rows.length-1)/2)]+ordered[Math.floor(rows.length/2)])/2):null
  return {n:rows.length,raw:avg(r=>r.raw),ci:ci(maps,rows),median,
    positive:rows.filter(r=>r.raw>0).length,negative:rows.filter(r=>r.raw<0).length,
    severe:rows.filter(r=>r.raw<=-10).length,
    downside:avg(r=>Math.max(0,-r.raw)),adverse:avg(r=>mean(r.delta,v=>Math.max(0,-v))),
    majorityLoss:rows.filter(r=>r.delta.filter(v=>v<0).length>r.delta.length/2).length,
    original:avg(r=>r.delta[0]),shifts}
}
const old=r=>M.v1311Q(r.x)
const next=r=>M.v1312Q(r.x)
export function assess(data,weights=M.v1312Weights){
  const evaluate=r=>M.v1312Q(r.x,weights)
  const maps=data.map(t=>t.config.seed)
  const turns=dataset(data)
  const best=(t,fn)=>choice(t,fn,-Infinity)
  for(const t of turns){
    for(const r of t.slots.flat())r.map=t.map
    t.before=choice(t,old)
    t.after=choice(t,evaluate)
  }
  const prior=turns.map(t=>t.before).filter(Boolean),final=turns.map(t=>t.after).filter(Boolean)
  const n=Math.min(prior.length,final.length)
  const quota=fn=>turns.map(t=>best(t,fn)).sort((a,b)=>fn(b)-fn(a)).slice(0,n)
  const bySkill=rows=>Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r.cast.skill)).map(([k,a])=>[k,stats(a,maps)]))
  // Classify the caster by information available before the choice. The
  // counterfactual outcomes below are a diagnostic only.
  const cost=r=>r.x.missHeal>0?'promotion':r.x.altWalk?'mobile':
    r.x.targets||r.x.altHeal>0?'other':'free'
  const byCost=rows=>Object.fromEntries(Object.entries(Object.groupBy(rows,cost)).map(([k,a])=>[k,stats(a,maps)]))
  const gaps=turns.map(t=>({map:t.map,raw:(t.after?.raw??0)-(t.before?.raw??0)}))
  const cases=turns.filter(t=>t.before||t.after).map(t=>{
    const describe=r=>r?{skill:r.cast.skill,by:r.cast.id,id:r.attack.id,target:r.attack.target,raw:round(r.raw),
      delta:r.delta,net:r.x.net,alt:r.x.bestAlt,walk:r.x.altWalk,altKill:r.x.altKill,
      heal:r.x.altHeal,backups:r.x.backups,boost:r.x.boostAttack,save:r.x.saved}:null
    return {map:t.map,round:t.round,seat:t.seat,before:describe(t.before),after:describe(t.after)}
  })
  return {maps:maps.length,turns:turns.length,prior:stats(prior,maps),final:stats(final,maps),
    sameCount:{n,prior:stats(quota(old),maps),final:stats(quota(evaluate),maps),immediate:stats(quota(r=>r.x.net),maps)},
    delta:round(mean(gaps,t=>t.raw)),ci:ci(maps,gaps),oldSkill:bySkill(prior),newSkill:bySkill(final),
    costs:{prior:byCost(prior),final:byCost(final)},
    changed:turns.filter(t=>t.before!==t.after).length,
    added:stats(turns.filter(t=>!t.before&&t.after).map(t=>t.after),maps),
    dropped:stats(turns.filter(t=>t.before&&!t.after).map(t=>t.before),maps),cases}
}
export function regression(data){
  const maps=data.map(t=>t.config.seed),oldRows=[],newRows=[],cases=[],newLosses=[]
  for(const t of dataset(data)){
    const p=choice(t,old),q=choice(t,next)
    const details=r=>r?{slot:t.slots.findIndex(s=>s.includes(r)),skill:r.cast.skill,caster:r.cast.id,
      striker:r.attack.id,target:r.attack.target,net:r.x.net,missHeal:r.x.missHeal??null,
      altAttack:r.x.altAttack,losses:r.delta.filter(n=>n<0).length}:null
    if(p)oldRows.push({...p,map:t.map})
    if(q)newRows.push({...q,map:t.map})
    if(q?.raw<0&&!(p?.raw<0))newLosses.push({
      map:t.map,seat:t.seat,round:t.round,skill:q.cast.skill,cast:q.cast.id,attack:q.attack.id,
      prior:p?.cast.skill??'direct',previous:round(p?.raw??0),current:round(q.raw),
      before:details(p),after:details(q)
    })
    if(p?.raw<0)cases.push({map:t.map,seat:t.seat,round:t.round,skill:p.cast.skill,
      cast:p.cast.id,attack:p.attack.id,previous:round(p.raw),current:round(q?.raw??0),
      action:q===p?'same':q?q.cast.skill:'direct',kind:p.kind,
      walked:!!p.x.altWalk,alternative:p.x.bestAlt,kill:p.x.altKill,
      replacement:p.x.backups,healing:p.x.altHeal,before:details(p),after:details(q)})
  }
  assert.equal(cases.length,39)
  assert.equal(oldRows.length,115)
  const benefits=rows=>stats(rows.filter(r=>r.kind==='buff'),maps)
  return {prior:stats(oldRows,maps),final:stats(newRows,maps),beforeBuff:benefits(oldRows),afterBuff:benefits(newRows),
    changed:cases.filter(t=>t.action!=='same').length,
    direct:cases.filter(t=>t.action==='direct').length,
    positive:cases.filter(t=>t.current>0).length,cases,newLosses}
}
