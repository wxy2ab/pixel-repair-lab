import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {setup as previousCampaign,processTasks} from './mistvale-evolution-outrider-games.mjs'
import {column} from './mistvale-evolution-outrider-column.mjs'
const revision=version([import.meta.url,'mistvale-evolution-outrider-column.mjs','mistvale-evolution-outrider-games.mjs',
  'mistvale-evolution-outrider-wing.mjs'])
const storm={mode:'near',start:4,stop:23,launch:13,bows:5,keep:10,group:20,stock:2,axis:1}
const options={storm,reserve:{...storm,mode:'flank',start:6,launch:16,stock:3,axis:-2},
  swift:{...storm,mode:'near',start:1,launch:9,stock:1,group:13,axis:0},
  late:{...storm,mode:'danger',start:10,launch:19,stock:2,group:18,axis:-1,stop:34}}
export function setup(){
  const {plan:prior,jobs,key:parent}=previousCampaign()
  const plan={revision,parent,previous:prior.previous,targets:prior.targets,options}
  const key=digest(plan)
  return {key,plan,jobs,dir:join(root,'training/mistvale/evolution/outrider',key)}
}
export function run({phase='storm',...opts}={}){
  const db=setup()
  const name=phase==='pilot'?'storm':phase
  assert.ok(options[name])
  const queue=db.plan.targets.toSorted((a,b)=>b.original.rank===2&&a.original.rank!==2?1:
    a.original.rank===2&&b.original.rank!==2?-1:a.id.localeCompare(b.id,'en'))
  const tasks=queue.slice(0,phase==='pilot'?2:10).map(t=>({id:t.id,arm:name,policy:options[name]}))
  return processTasks(db,tasks,phase,opts,column)
}
if(import.meta.main)run(parseArgs({options:{phase:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}}).values)
