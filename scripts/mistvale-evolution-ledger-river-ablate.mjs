// Isolate the actual stage-37 strategy head, without opening and assist.
// The controller and its historical comparator each permit one edit.
// Therefore identical first trigger + option on one root is exact reuse.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {census} from './mistvale-evolution-river-refresh-scan.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home} from './mistvale-evolution-ledger-river-source.mjs'
import {context,panel} from './mistvale-evolution-ledger-river-cycle.mjs'
import {label,play,queue} from './mistvale-evolution-ledger-river-play.mjs'
import {trigger,token,versions} from './mistvale-evolution-ledger-river-policy.mjs'
import {compare} from './mistvale-evolution-ledger-river-learn.mjs'
const revision=version([import.meta.url,'mistvale-evolution-ledger-river-cycle.mjs'])
const get=(folder,k)=>read(join(folder,k+'.json'))
export async function ablate(verify=false){
  const state=context(),stage=37
  const {controls,tip}=panel(stage,state.tip,state.config.source)
  const saved=stagePath(state.folder,stage),original=stagePath(river,stage)
  const source=get(saved,'summary'),training=get(saved,'training')
  assert.equal(source.tip,tip)
  assert.equal(source.training,digest(training))
  const raw=get(original,'model'),committed=get(original,'summary')
  assert.equal(digest(raw),committed.hashes.model)
  assert.equal(raw.strategyLimit,1)
  assert.deepEqual(Object.keys(raw).sort(),['heads','schema','stage','strategyLimit'])
  const weights={...raw,heads:{strategy:raw.heads.strategy}},rows=training.rows
  for(const r of rows){
    const c=controls.find(t=>t.id===r.id)
    assert.equal(r.input,digest(c.row))
    const nodes=census(c.row)
    assert.equal(r.nodes,digest(nodes))
    assert.deepEqual(r.events.draft,trigger(nodes,versions.draft))
    r.events.submitted=trigger(nodes,weights)
  }
  const jobs=queue(rows,rows.map(r=>({id:r.id,k:'submitted',weights})))
  const plan={revision,history:digest(source),tip,key:state.key,input:digest(rows),weights,jobs}
  const key=digest(plan),folder=join(home,'ablate',key)
  const same=rows.filter(t=>token(t.events.draft)===token(t.events.submitted))
  const n=same.filter(t=>t.events.draft).length
  const agreement={same:n,inactive:same.length-n,distinct:rows.length-same.length,missing:jobs.length}
  console.error(agreement)
  assert.ok(jobs.length<=6,'Automatic ablation capped at six extra games')
  const release=verify?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,verify)
    const played=await play({rows,controls,jobs,folder,source:key,verify,threads:1,
      progress:(i,n)=>console.error(i+'/'+n)})
    const comparison=compare(rows,{2:'submitted',3:'submitted',4:'submitted'})
    const opportunities=rows.map(r=>({id:r.id,sides:r.sides,base:r.base.win,
      old:r.events.draft,submitted:r.events.submitted,pick:label(r,'submitted').win}))
    const timing=Object.fromEntries([...Map.groupBy(opportunities,t=>t.submitted?.round??'none')].map(([k,xs])=>
      [k,{n:xs.length,wins:xs.filter(t=>t.base).length,rescued:xs.filter(t=>!t.base&&t.pick).length,
        broken:xs.filter(t=>t.base&&!t.pick).length}]))
    const summary={key,agreement,timing,played:digest(played),comparison:digest(comparison),
      opportunities:digest(opportunities),result:comparison.all.learned}
    for(const [k,x] of Object.entries({played,comparison,opportunities,summary}))write(folder,k,x,verify)
    return summary
  }finally{release()}
}
if(import.meta.main)console.log(await ablate(process.argv.includes('--verify')))
