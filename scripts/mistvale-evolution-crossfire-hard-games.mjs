import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {original,home,previous} from './mistvale-evolution-crossfire-hard-source.mjs'
import {crossfire} from './mistvale-evolution-crossfire-hard-policy.mjs'
const revision=version([import.meta.url,...['crossfire-hard-source','crossfire-hard-policy','pivot-hard-source',
 'sentry-hard-games','contact-field','bastion-hard-source'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const key='878da30129e20917d4423bdbb9c7e2df56b23ed58f7422c4e312ecf3f8fc23b8'
export function sources(){
  const roots=original(),dir=join(home,'source',key)
  const plan=read(join(dir,'plan.json')),rows=read(join(dir,'rows.json')),meta=read(join(dir,'summary.json'))
  assert.equal(digest(plan),key)
  assert.deepEqual(meta,{key,hash:digest(rows)})
  assert.equal(plan.previous,previous)
  assert.deepEqual(plan.links,Object.values(roots).map(t=>t.link))
  const first={}
  for(const row of rows){
    const data=read(join(dir,row.id+'.json'))
    assert.equal(digest(data),row.hash)
    assert.equal(data.link,roots[row.id].link)
    assert.equal(data.first,row.first)
    first[row.id]=row.first
  }
  return {roots,first}
}
export function options(){
  return parseArgs({options:{group:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}}).values
}
export function trials(driver,proposals,source,opts){
  const {roots,first}=sources()
  const plans=proposals.map(({id,arm,offset=0,spec})=>({id,arm,start:first[id]+offset,spec}))
  const db=design(roots,plans,{previous,source,key,revision})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,driver,opts)
}
export function run({group='battery',...options}={}){
  const spec=group==='battery'?{cost:.83,lord:27,max:6,span:4}:{cost:.25,lord:4,max:4,span:3}
  assert.ok(['battery','close'].includes(group))
  const ids=['4-65','1-119','1-20','6-39','1-125','1-53','5-50','2-103']
  return trials(crossfire,ids.map(id=>({id,arm:group,spec})),revision,options)
}
if(import.meta.main)run(options())
