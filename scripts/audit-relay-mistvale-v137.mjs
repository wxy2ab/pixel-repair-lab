// Freeze the first evaluation, then compare four controllers on untouched
// terrain. Only complete rotations can contribute matched opponent rates.
import assert from 'node:assert/strict'
import {boards,training,version} from './relay-mistvale-v137.mjs'
import {M} from './mistvale-v137-runtime.mjs'
import {oldMaps,compare} from './audit-mistvale-v136.mjs'
import {read as prior} from './arena-mistvale-v136.mjs'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {panel,panels,json,write,summary,timeout,won} from './mistvale-v137-panels.mjs'
await import('../games/mistvale/v137-relay-weights.js')
await import('../games/mistvale/v137-relay.js')
const count=(rows,fn)=>rows.filter(fn).length
function decisions(t){
  const start=t.choices.find(x=>x.round===12)
  if(!start)return 'earlyExit'
  if(start.choice==='advance')return 'advance'
  return t.choices.find(x=>x.round===21)?.choice??'noFollowUp'
}
function contrast(rows,ref){
  const changed=count(rows,(t,i)=>t.actionsSHA256!==ref[i].actionsSHA256)
  const rescued=count(rows,(t,i)=>timeout(ref[i])&&won(t))
  const defeated=count(rows,(t,i)=>timeout(ref[i])&&!timeout(t)&&!won(t))
  const added=count(rows,(t,i)=>!timeout(ref[i])&&timeout(t))
  return {...paired(rows,ref).all,changed,rescued,defeated,added}
}
function breakdown(rows){
  const out={}
  for(const [k,group] of Object.entries(Object.groupBy(rows,decisions))){
    out[k]={...summary(group),restored:count(group,t=>Object.keys(t.actions).some(k=>k.endsWith('restore/recruit')))}
  }
  return out
}
function endgames(rows){
  const exited=t=>t.result.outAt[t.seat]!==null
  const ahead=t=>t.result.hp[t.seat]*2>sum(t.result.hp)
  const sum=a=>a.reduce((n,x)=>n+x,0)
  const used=(t,op)=>Object.keys(t.actions).some(k=>k.endsWith('/'+op))
  const stalled=rows.filter(timeout)
  const pending=stalled.filter(t=>!exited(t))
  return {...summary(rows),eliminated:count(rows,exited),
    outBy16:count(rows,t=>exited(t)&&t.result.outAt[t.seat]<=16),
    timeoutAfterExit:count(stalled,exited),timeoutActive:pending.length,
    majorityWhileActive:count(pending,ahead),hire:count(rows,t=>used(t,'hireHero')),
    bond:count(rows,t=>used(t,'bond'))}
}
export function audit(){
  const seen=oldMaps()
  const add=t=>{seen.seeds.add(t.config.seed);seen.terrains.add(t.terrainHash)}
  for(const k of ['fresh/base','transfer/base','direct/versus135','safety/base'])prior(k).forEach(add)
  for(const key of Object.keys(panels))panel(key+'/base').forEach(add)
  const fit=json('relay/fit')
  assert.deepEqual(M.v137bWeights,fit.model)
  assert.deepEqual(M.v137bModel.weights,fit.model)
  for(const h of Object.values(fit.model.heads)){
    for(const n of [14,13,3,2])assert.equal(h.w.at(-n),0)
  }
  for(const [id,sha] of Object.entries(fit.sources)){
    assert.ok(['school/base','school/reserveCorps',...training.map(k=>'relay/'+k)].includes(id))
    assert.equal(json(id).sha,sha)
  }
  const tasks=boards(),files={}
  const get=arm=>{
    const id='relay/'+arm,records=panel(id),meta=json(id)
    files[id]=meta.sha
    assert.equal(meta.digest,version(arm))
    assert.equal(verifyGames(records,tasks,arm==='base'?seen:undefined),108)
    for(const [k,v] of Object.entries(summary(records)))assert.equal(meta[k],v)
    return records
  }
  const base=get('base'),old=get('old'),fixed=get('reserveCorps'),rows=get('final')
  for(const [i,t] of rows.entries()){
    assert.deepEqual(base[i].result,base[i-t.seat].result)
    assert.equal(base[i].actionsSHA256,base[i-t.seat].actionsSHA256)
    assert.ok(!base[i].stats)
    const expected=[12,21].filter(n=>t.trace.length>=n&&!(n===21&&t.choices[0].choice==='advance'))
    assert.deepEqual(t.choices.map(c=>c.round),expected)
    for(const {x,choice,round} of t.choices){
      assert.ok(x.every(Number.isFinite))
      assert.equal(choice,M.v137bPick(x,fit.model,round))
      assert.deepEqual(x,fixed[i].choices.find(c=>c.round===round).x)
    }
    const kind=decisions(t)
    if(!training.includes(kind))assert.equal(t.actionsSHA256,fixed[i].actionsSHA256)
    for(const [j,r] of t.trace.entries()){
      const n=j+1
      assert.equal(r.round,n)
      const name=kind==='advance'?(n>=12&&n<32?'advance':'base'):
        n<16||n>=(kind==='pressure'?40:36)?'base':n<21?'reserveCorps':kind
      assert.equal(r.name,name)
    }
  }
  const group=accept=>{
    const a=rows.filter(accept),b=base.filter(accept),o=old.filter(accept),f=fixed.filter(accept)
    return {base:summary(b),old:summary(o),fixed:summary(f),relay:summary(a),vsOld:contrast(a,o),
      vsFixed:contrast(a,f),outcomes:compare(a,b,'v135'),decisions:breakdown(a)}
  }
  const result={files,all:group(()=>true),standard:group(t=>t.i<24),stress:group(t=>t.i>=24)}
  result.all.endgames={overall:endgames(rows),bySides:{}}
  for(const n of [2,3,4]){
    const matches=rows.filter(t=>t.config.sides===n)
    const byRace=Object.groupBy(matches,t=>t.config.races[t.seat])
    result.all.endgames.bySides[n]={overall:endgames(matches),
      byRace:Object.fromEntries(Object.entries(byRace).map(([k,a])=>[k,endgames(a)]))}
  }
  for(const [id,r] of Object.entries(result)){
    if(id!=='files')console.log(id,r.relay,r.outcomes.report.all.matchedRate,r.vsOld.gapPP,r.vsFixed.gapPP,r.decisions)
  }
  return result
}
if(import.meta.main)write('relay/audit',audit())
