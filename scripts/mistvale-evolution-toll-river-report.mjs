// One map per seat assignment, one cohort vote. Keep old and new
// contenders, and record every first command where a win changed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {assess} from './mistvale-evolution-crossfire-river-cycle.mjs'
import {home as old} from './mistvale-evolution-ledger-river-source.mjs'
import {independent} from './mistvale-evolution-ledger-river-cycle.mjs'
import {token} from './mistvale-evolution-ledger-river-policy.mjs'
import {home,run} from './mistvale-evolution-toll-river-cycle.mjs'
const prior='59c4ac68871879fdbe3966ed652516b0d19c5bf12fad18fed141e383889b5a58'
const revision=version([import.meta.url,'mistvale-evolution-toll-river-cycle.mjs'])
const get=(d,k)=>read(join(d,k+'.json'))
const profiles=xs=>({
  learned:assess(xs),
  repeated:assess(xs.map(t=>({...t,candidate:t.old}))),
  vsRepeated:assess(xs.map(t=>({...t,base:t.old})))
})
export function cases(rows,games,routes,played){
  const evidence=[]
  assert.equal(rows.length,games.length)
  const points=['old','candidate']
  for(const t of games){
    const r=rows.find(x=>x.id===t.id)
    assert.ok(r&&r.seed===t.seed&&r.sides===t.sides)
    assert.deepEqual(t.base,r.base)
    const variants={}
    for(const slot of points){
      const k=slot==='old'?'draft':routes[r.sides]
      const event=r.events[k]
      if(!event){assert.deepEqual(t[slot],t.base);continue}
      const p=played.find(x=>x.id===t.id&&token(event)===token(x.trigger))
      assert.ok(p)
      assert.deepEqual(t[slot],p.outcome)
      assert.equal(!!p.first,t[slot].hash!==t.base.hash)
      variants[slot]={k,event,first:p.first,win:p.outcome.win,rounds:p.outcome.rounds,trace:p.outcome.hash}
    }
    if(points.some(k=>t.base.win!==t[k].win))
      evidence.push({id:r.id,sides:r.sides,seed:r.seed,seat:r.seat,
        base:{win:r.base.win,rounds:r.base.rounds,trace:r.base.hash},variants})
  }
  return evidence
}
export async function report(through=38,verify=false){
  const {key}=await run({through,verify:true,threads:1,latestOnly:true})
  const seals=[],wins=[],games=[],roots=[]
  for(let n=37;n<=through;n++){
    const d=n===37?stagePath(join(old,'cycles',prior),n):stagePath(join(home,'cycles',key),n)
    const summary=get(d,'summary'),comparison=get(d,'comparison'),training=get(d,'training')
    assert.equal(summary.comparison,digest(comparison))
    assert.equal(summary.training,digest(training))
    const log=n===38?stagePath(join(old,'cycles',prior),n):d
    const played=get(log,'played')
    assert.equal(digest(played),get(log,'summary').played)
    assert.deepEqual(profiles(comparison.games),comparison.all)
    wins.push(...cases(training.rows,comparison.games,summary.routes,played))
    games.push(...comparison.games)
    roots.push(...training.rows)
    seals.push({stage:n,summary:digest(summary),commands:digest(played)})
  }
  independent([],roots)
  const plan={revision,key,seals},id=digest(plan),folder=join(home,'reports',id)
  const summary={id,through,maps:games.length,swings:digest(wins),aggregate:profiles(games),
    bySide:Object.fromEntries([2,3,4].map(n=>[n,profiles(games.filter(t=>t.sides===n))])),
    cohort:'rolling training-only, changing player chosen from prior periods',promotion:false}
  for(const [k,v] of Object.entries({plan,swings:wins,summary}))write(folder,k,v,verify)
  return summary
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  const r=await report(Number(v.through??38),v.verify)
  console.log(r.id,r.maps,r.aggregate.learned.gate)
}
