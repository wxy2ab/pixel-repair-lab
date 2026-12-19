// Follow the two additional wins. Reuse a candidate class across training
// seats, selecting a site only when a direct construction quote was seen.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {home,parents} from './mistvale-evolution-bastion-hard-source.mjs'
import {build} from './mistvale-evolution-bastion-hard-build.mjs'
export const previous='1a54d4084df66ab54a535a252c22a79fd29d01f5f0835928ce6501969a693a14'
export {home}
const revision=version([import.meta.url,...['bastion-hard-source','bastion-hard-build','bastion-hard-archive',
 'sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const groups={
  open:[['1-20',2],['4-65',2],['1-53',1],['1-119',2],['2-103',2],['6-39',2],['1-125',2],['5-50',2,'hall']],
  delayed:[['4-65',6],['1-20',6],['1-125',6],['2-103',6],['1-119',6],['6-39',6],['5-50',2,'forge'],['1-53',2,'hall']],
  late:[['1-20',11],['1-119',11],['2-103',11],['6-39',11],['1-125',12],['4-65',5],['5-50',4,'hall'],['1-53',4,'forge']],
  other:[['4-65',3],['1-20',4],['1-125',8],['1-119',4],['6-39',4],['2-103',4],['1-53',2,'forge'],['5-50',2,'armory']]
}
export function run({group='open',verify=false,repeat=false}={}){
  const prior=load(previous),roots=parents()
  const plans=groups[group].map(([id,start,site='sanctum'])=>({id,start,arm:group,spec:{site}}))
  assert.deepEqual(plans.map(t=>t.id).sort(),prior.remaining.toSorted())
  const db=design(roots,plans,{revision,previous,group})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,build,{verify,repeat})
}
if(import.meta.main)run(parseArgs({options:{group:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
