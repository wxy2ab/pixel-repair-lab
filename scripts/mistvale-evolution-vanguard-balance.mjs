// The timing policy was trained on search-0..2. To measure its in-sample
// advantage, price "keep" using a timing head that never trained on this
// map. Do not extrapolate across any earlier timing decision. The altered
// continuation is still the actual completed game with the deployed head.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {samples as timingData} from './mistvale-evolution-entry-data.mjs'
import {build} from './mistvale-evolution-entry-fit.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {panel} from './mistvale-evolution-mandate-data.mjs'
import {samples} from './mistvale-evolution-vanguard-data.mjs'
import {labels,frozen,dir as home,assess} from './mistvale-evolution-vanguard-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'

const revision=version([import.meta.url,...['entry-data','entry-fit','entry-policy','mandate-data',
  'vanguard-data','vanguard-fit','rendezvous-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'balance',revision)
export function paired(row,source,other){
  assert.deepEqual([row.index,row.key,row.j,row.seat],[source.index,source.key,source.j,source.seat])
  assert.deepEqual(row.control,source.games[row.before])
  const e=source.events.find(t=>t.arms[0]===1)
  const arm=e?entryChoice(e.x,other):0
  // If a timing vote has already happened at turn entry, another head
  // might never get the same purchase menu. Exclude it from this fit.
  const usable=!!row.offer&&(!e||e.offset>row.offer.offset)
  const control=source.games[arm]
  return {...row,offer:usable?row.offer:null,control,arm,old:row.control}
}
export function train(verify=false){
  const base=frozen(),groups=[0,1,2],blocks=groups.map(samples)
  const maps=[...new Set(blocks.flatMap(t=>t.rows.map(r=>r.key)))].sort()
  assert.deepEqual(base.plan.maps,maps)
  const timeline=groups.map(timingData)
  const details=[],folds=[],all=[]
  for(const index of groups){
    const set=blocks[index].rows,source=panel(index)
    const train=timeline.flatMap((t,k)=>k===index?[]:t.rows)
    const keys=new Set(train.map(t=>t.key))
    assert.equal(keys.size,72)
    assert.ok(set.every(r=>!keys.has(r.key)))
    const timing={models:build(train,24),margin:.025,caution:.15}
    const adjusted=set.map((r,j)=>paired(r,source.rows[j],timing))
    const usable=adjusted.filter(t=>t.offer)
    all.push(...usable)
    const wins=(rows,k)=>rows.filter(t=>t[k].win).length
    folds.push({index,train:[...keys].sort(),head:digest(timing),paired:usable.length,
      earlier:set.filter(r=>r.offer).length-usable.length,old:wins(usable,'old'),other:wins(usable,'control'),
      trial:wins(usable,'candidate'),all:[wins(adjusted,'old'),wins(adjusted,'control')]})
    details.push(adjusted.map(r=>({arm:r.arm,used:!!r.offer,control:r.control.hash})))
  }
  const plan={revision,base:base.key,inputs:blocks.map(t=>t.summary.hash),history:timeline.map(t=>t.summary.hash),
    correction:{leaf:24,margin:.025,caution:.15},fit:{trees:64,depth:6,draws:40,leaf:23,seed:32736},
    caution:.15,margin:.02,maps}
  const model={forest:fit(labels(all),plan.fit),caution:plan.caution,margin:plan.margin}
  const seal={plan:digest(plan),model:digest(model),details:digest(details),folds:digest(folds)}
  const locked=verify||existsSync(join(dir,'seal.json'))
  for(const [k,v] of Object.entries({plan,model,details,folds,seal}))write(dir,k,v,locked)
  console.log(JSON.stringify({dir,key:digest(seal),n:all.length,folds:folds.map(({index,paired,earlier,old,other,trial})=>
    ({index,paired,earlier,old,other,trial}))}))
  return corrected()
}
export function corrected(){
  const f=name=>read(join(dir,name+'.json'))
  const plan=f('plan'),model=f('model'),details=f('details'),folds=f('folds'),seal=f('seal')
  assert.equal(plan.revision,revision)
  assert.equal(plan.base,frozen().key)
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model),details:digest(details),folds:digest(folds)})
  return {key:digest(seal),model,plan,folds}
}
export function held(index,verify=false){
  assert.ok(index>=3)
  const a=frozen(),b=corrected(),set=samples(index)
  assert.ok(set.rows.every(t=>!b.plan.maps.includes(t.key)))
  const rows=set.rows
  const result=[a.model,b.model].map(m=>assess(rows,m))
  const details=result.map(t=>t.picks)
  const summary={key:b.key,index,source:set.summary.hash,details:digest(details),reported:result.map(t=>t.metrics)}
  const folder=join(dir,'search-'+index)
  write(folder,'details',details,verify)
  write(folder,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},held:{type:'string'}}})
  if(v.held)for(const index of v.held.split(',').map(Number))held(index,v.verify)
  else train(v.verify)
}
