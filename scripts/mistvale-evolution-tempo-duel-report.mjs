// Timing and unit drilldown is post hoc. No training reads by the
// scenario or restart models, and no missing branches imputed as losses.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {source,train,test,loadBlock,get,home,commit} from './mistvale-evolution-tempo-duel-source.mjs'
import {menu,frozen,contrast} from './mistvale-evolution-tempo-duel.mjs'
import {dest} from './mistvale-evolution-beacon-review.mjs'
import {folder as atlas} from './mistvale-evolution-beacon-atlas.mjs'
import {folder as streams,audit} from './mistvale-evolution-beacon-harvest.mjs'
import {book} from './mistvale-evolution-beacon-transfer.mjs'
const revision=version([import.meta.url,'mistvale-evolution-tempo-duel-late.mjs',
  'mistvale-evolution-beacon-review.mjs','mistvale-evolution-beacon-harvest.mjs','mistvale-evolution-beacon-transfer.mjs'])
const key='01f191f98bb98a361d3175d9fb68dcd0d6cf5c577f77ac0e4aa1acc6eb650506',last='3c7e8beada806c2d3e823aa509460049fa46908920d5af409590225e18ba80f2'
const by=(xs,f,run)=>Object.fromEntries([...Map.groupBy(xs,f)].map(([k,v])=>[k,run(v)]))
const count=(xs,f)=>xs.filter(f).length
const panel=k=>k<=22?'fit':k<=26?'forward':'additional'
const arms=['safer','muster','march','group']
export function tactical(rows){
  const data=menu(rows,arms)
  const maps=Map.groupBy(rows,t=>t.terrain)
  for(const a of maps.values())assert.deepEqual(a.map(t=>t.seat).sort(),[0,1])
  return {...data,maps:maps.size}
}
function controls(){
  const earlier=get(dest,'best'),summary=get(dest,'summary')
  assert.equal(summary.hash,digest(earlier))
  const control=get(atlas,'summary'),records=get(atlas,'rows')
  assert.equal(control.hash,digest(records))
  assert.equal(earlier.length,648)
  const old=earlier.flatMap((t,j)=>{
    assert.deepEqual(t.best.result,records[j].previous)
    if(t.players!==2)return []
    const {i,seat,terrain,index:k,base,results}=t
    return [{i,seat,terrain,k,base,...results}]
  })
  const shared=join(streams,'14'),proof=get(shared,'summary'),items=get(shared,'rows')
  assert.equal(digest(get(shared,'plan')),proof.key)
  assert.equal(digest(items),proof.hash)
  assert.deepEqual(get(shared,'verified'),{hash:digest(proof),links:audit(items)})
  const fresh=items.flatMap(({policy:p,results})=>p.players===2?[{k:14,i:p.i,seat:p.seat,terrain:p.terrain,base:p.base,...results}]:[])
  assert.equal(old.length,144)
  assert.equal(fresh.length,24)
  assert.equal(new Set([...old,...fresh].map(t=>t.terrain)).size,84)
  const alt=book(),paired=alt.rows.filter(t=>t.players===2).map(t=>{
    const r=old.find(r=>r.terrain===t.terrain&&r.seat===t.seat)
    assert.equal(t.i,r.i)
    return {...r,shared:t.before,transfer:t.after}
  })
  assert.equal(paired.length,12)
  return {proofs:[digest(summary),digest(control),digest(proof),digest(alt.summary)],old,fresh,paired,
    measures:{v1312:tactical(old),shared:tactical(fresh),batch:by(old,t=>t.k,tactical),
      match:{v1312:contrast(paired,t=>t.base,t=>t.muster),shared:contrast(paired,t=>t.shared,t=>t.transfer)}}}
}
const field=r=>({...contrast(r,t=>t.base,t=>t.e),base:count(r,t=>t.base.win),
  maps:new Set(r.map(t=>t.terrain)).size,wonMaps:new Set(r.filter(t=>!t.base.win&&t.e.win).map(t=>t.terrain)).size})
export function profile(rows){
  const all=rows.flatMap(t=>t.edits.filter(e=>e.parent===-1&&e.kind==='strategy'&&e.to==='battery').map(e=>{
    const siblings=t.edits.filter(other=>other!==e&&other.parent===-1&&other.at===e.at)
    assert.equal(e.source??t.base.hash,t.base.hash)
    assert.ok(siblings.every(s=>s.prefix===e.prefix&&s.offset===e.offset&&s.from===e.from))
    return {k:t.k,i:t.i,seat:t.seat,rival:t.rival,terrain:t.terrain,base:t.base,e,siblings,
      rules:t.ctx.mode+'/'+t.ctx.victory,first:t.edits[0]===e}
  }))
  const early=all.filter(t=>t.e.round===5&&t.e.from==='levy')
  const moves=all.filter(t=>t.e.pivot)
  const lines=all.filter(t=>t.siblings.length)
  const summary={all:field(all),from:by(all,t=>t.e.from,field),early:field(early),byStage:by(early,t=>t.k,field),
    earlyFirst:field(early.filter(t=>t.first)),earlyRules:by(early,t=>t.rules,field),
    earlyRival:by(early,t=>t.rival,field),earlyPeriod:by(early,t=>panel(t.k),field),
    changes:by(moves,t=>t.e.pivot.from+' -> '+t.e.pivot.next.kind,field),
    recruits:by(moves.filter(t=>t.e.pivot.next.kind==='recruit'),t=>t.e.pivot.next.type,field),
    matched:{n:lines.length,onlyBattery:count(lines,t=>!t.base.win&&t.e.win&&t.siblings.every(q=>!q.win)),
      onlySibling:count(lines,t=>!t.base.win&&!t.e.win&&t.siblings.some(q=>q.win))}}
  return {all,summary}
}
export function run(verify=false){
  const fit=frozen(key),path=join(fit.dir,'later',last)
  const plan=get(path,'plan'),late=get(path,'rows')
  assert.equal(last,digest(plan))
  assert.equal(plan.key,key)
  for(const {k,hash} of plan.proof)assert.equal(hash,digest(late.filter(t=>t.k===k)))
  const batches=[...train,...test].map(loadBlock)
  const rows=batches.flatMap(t=>t.rows).concat(late)
  assert.equal(rows.length,new Set(rows.map(t=>t.terrain)).size)
  const {all,summary}=profile(rows)
  const {proofs,measures,...pairs}=controls()
  const stamp={key,revision,source,last,inputs:batches.map(t=>t.receipt),proofs,profiles:digest(all),pairs:digest(pairs)}
  const id=digest(stamp),dir=join(home,key,'retrospective',id),locked=verify||existsSync(join(dir,'seal.json'))
  const results={summary,measures}
  for(const [k,v] of Object.entries({plan:stamp,battery:all,tactical:pairs,results,seal:{id,hash:digest(results)}}))commit(dir,k,v,locked)
  console.log(JSON.stringify({id,early:summary.early,matched:summary.matched,...measures,batch:undefined}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
