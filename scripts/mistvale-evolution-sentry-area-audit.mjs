// Post-hoc decomposition only. No paths from this module back into
// inference. Oracle columns answer "where did the error enter?".
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {inputs,test} from './mistvale-evolution-beacon-area-source.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {design,project} from './mistvale-evolution-sentry-area-policy.mjs'
import {frozen,prior,commit} from './mistvale-evolution-sentry-area.mjs'
const key='9225e6aed2f354167a6833016d83c72f3a784de5e416825a1a877d33d8726099'
const blocks={exploration:'1eee35a30c3786a17667450f1bb5de02f72865a2da669e072c4f1becbc82e909',shared:'7242641d8cd9daba5817628134f2f62af8f3887a0082b94f11226593c6fa6434'}
const revision=version([import.meta.url,'mistvale-evolution-sentry-area.mjs','mistvale-evolution-sentry-area-policy.mjs'])
const get=(d,n)=>read(join(d,n+'.json'))
const count=(xs,f)=>xs.filter(f).length
export function oracle(d,model,p,h){
  if(!h?.distance)return null
  const {to,rank,moved,distance,type}=h
  const actual=d.units.find(u=>u.id===to.id)
  const current={one:distance.one,two:distance.two,rank,type,moved,to}
  if(!actual){assert.equal(rank,0);return {...current,available:false}}
  assert.ok(rank)
  const known=project({...d,units:[actual]},model,p.sites.meeting[0])
  const closest=items=>Math.min(...items.map(x=>gap(x,to)))
  const best=actual.options.slice().sort((a,b)=>gap(a.p,to)-gap(b.p,to))[0]
  return {...current,available:true,
    givenTargetOne:closest(known.one),givenTargetTwo:closest(known.two),
    anyMarker:gap(best.p,to),mode:best.mode,side:best.side}
}
function summarize(items){
  const all=items.filter(Boolean),seen=all.filter(t=>t.available)
  const report=rows=>({n:rows.length,rank1:count(rows,t=>t.rank===1),
    one:count(rows,t=>t.one<=4),two:count(rows,t=>t.two<=4),
    knownOne:count(rows,t=>t.givenTargetOne<=4),knownTwo:count(rows,t=>t.givenTargetTwo<=4),
    anyMarker:count(rows,t=>t.anyMarker<=4),missedDespiteChoice:count(rows,t=>t.anyMarker<=4&&t.givenTargetTwo>4),
    missedAllMarkers:count(rows,t=>t.anyMarker>4)})
  return {n:all.length,missing:all.length-seen.length,observed:report(seen),champion:report(seen.filter(t=>t.rank===1)),
    long:report(seen.filter(t=>t.moved>=12)),close:report(seen.filter(t=>t.moved<=4))}
}
export function audit(mode,verify=false){
  assert.ok(Object.hasOwn(blocks,mode))
  const fit=frozen(key)
  const path=join(fit.dir,mode,blocks[mode])
  const seal=get(path,'seal'),rows=get(path,'rows'),predictions=get(path,'predictions'),plan=get(path,'plan')
  assert.equal(plan.key,key)
  assert.equal(plan.mode,mode)
  assert.equal(digest(plan),seal.id)
  assert.equal(seal.id,blocks[mode])
  assert.equal(digest(predictions),plan.prediction)
  assert.equal(digest(rows),seal.hash)
  const snapshots=mode==='shared'?[get(path,'public')]:test.map(k=>inputs(k,{seal:prior,verify:true}).rows)
  assert.deepEqual(snapshots.map(t=>digest(t)),plan.inputs.map(t=>t.hash))
  let j=0
  const diagnostic=predictions.flatMap((pack,k)=>pack.map((p,n)=>{
    const r=rows[j++],t=snapshots[k][n]
    for(const key of ['i','seat','terrain']){
      assert.equal(p[key],r[key])
      assert.equal(p[key],t[key])
    }
    const {i,seat,terrain,index}=r,d=design(t.x)
    return {i,seat,terrain,index,a:oracle(d,fit.model,p,r.a),b:oracle(d,fit.model,p,r.b)}
  }))
  assert.equal(j,rows.length)
  const result={revision,key,mode,seal,hash:digest(diagnostic),posthoc:true,
    a:summarize(diagnostic.map(t=>t.a)),b:summarize(diagnostic.map(t=>t.b))}
  const dir=join(fit.dir,'diagnostic',digest(result))
  const locked=verify||existsSync(join(dir,'summary.json'))
  commit(dir,'rows',diagnostic,locked)
  commit(dir,'summary',result,locked)
  return {dir,result}
}
if(import.meta.main)for(const k of Object.keys(blocks)){
  const {dir,result}=audit(k,process.argv.includes('--verify'))
  console.log(JSON.stringify({dir,a:result.a,b:result.b}))
}
