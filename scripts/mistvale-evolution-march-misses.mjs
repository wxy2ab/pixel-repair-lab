// Retrospective error decomposition on the original trajectory. The
// actual opponent and the full pool are for scoring only, never policies.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {folder,trained} from './mistvale-evolution-march-fit.mjs'
import {readAlerts,home} from './mistvale-evolution-march-alerts.mjs'
import {prepare} from './mistvale-evolution-march-policy.mjs'
import {marchDesign} from './mistvale-evolution-march-field.mjs'

export function classify(t,pool=[],zones=[]){
  if(!t.called)return 'silent'
  if(!t.actual)return 'outside'
  if(t.actual.step<3)return 'early'
  const err=p=>errors(p,t.actual,t.seat,t.players)
  const rank=zones.findIndex(p=>err(p).hit)
  if(rank===0)return 'top'
  if(rank>0)return 'alternate'
  if(!pool.some(p=>err(p).hit))return 'missing'
  return zones.some(p=>err(p).correct)?'position':'opponent'
}
function assess(index,model){
  const group='dev-'+index,{rows,summary}=readAlerts(index),data=frames(group)
  assert.equal(summary.before.source,digest(data.seal))
  const calls=packed(join(home,group,'forecast.json.gz')).filter(t=>t.march)
  const raw=new Map(calls.map(t=>[t.id,t]))
  assert.equal(calls.length,raw.size)
  const records=rows.map((r,j)=>{
    const {id,seat,i,terrain}=r
    const obs=data.rows[j]
    assert.deepEqual([id,seat,i,terrain],[obs.id,obs.seat,obs.i,obs.terrain])
    const meta={index,i,seat,terrain}
    if(!r.called||!r.actual||r.actual.step<3)return {...meta,base:classify(r),march:classify(r)}
    const call=raw.get(id)
    assert.equal(call.offset,r.offset)
    const k=obs.frames.findIndex(t=>t.offset===r.offset)
    assert.ok(k>=0)
    const history=obs.frames.slice(Math.max(0,k-2),k+1).map(t=>t.observation)
    const {base}=prepare(history,seat)
    const evaluate=(key,design,ranker)=>{
      const result=frontPredict(ranker,design)
      assert.deepEqual(result,call[key])
      const {zones}=result
      assert.equal(zones.findIndex(p=>errors(p,r.actual,seat,r.players).hit)+1,r[key])
      return classify(r,design.fronts.flatMap(t=>t.plans),zones)
    }
    return {...meta,base:evaluate('base',base,model),
      march:evaluate('march',marchDesign(history,seat,base),{...model,location:model.march})}
  })
  return {source:digest(summary),records}
}
function counts(rows){
  return Object.fromEntries(['base','march'].map(key=>[key,Object.fromEntries(
    Object.entries(Object.groupBy(rows,t=>t[key])).map(([k,g])=>[k,g.length]))]))
}
export function audit(verify=false){
  const {model:m,seal}=trained(),model={...teamModel().model,march:m}
  const panels=[17,18,11,12,13].map(i=>assess(i,model))
  const plan={revision:version([import.meta.url,...['march-alerts','march-policy','march-field',
    'rendezvous-front','rendezvous-observe'].map(t=>'mistvale-evolution-'+t+'.mjs')]),
    seal,inputs:panels.map(t=>t.source)}
  const key=digest(plan),dir=join(folder,'misses',key)
  const rows=panels.flatMap(t=>t.records)
  const s={plan,hash:digest(rows),fresh:counts(rows.filter(t=>t.index>=17)),
    prior:counts(rows.filter(t=>t.index<17))}
  write(dir,'rows',rows,verify)
  write(dir,'summary',s,verify)
  console.log({key,fresh:s.fresh,prior:s.prior})
  return s
}
if(import.meta.main)audit(process.argv.includes('--verify'))
