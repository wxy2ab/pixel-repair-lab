// Retain a fully played first elimination and change only the next rally.
// The selector may inspect the previous trial. The fresh controller receives
// only a start round and policy parameters, never archived moves or outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {processTasks} from './mistvale-evolution-outrider-games.mjs'
import {setup as previousCampaign} from './mistvale-evolution-outrider-campaign.mjs'
import {column} from './mistvale-evolution-outrider-column.mjs'

const revision=version([import.meta.url,'mistvale-evolution-outrider-column.mjs','mistvale-evolution-outrider-games.mjs',
  'mistvale-evolution-outrider-campaign.mjs'])
export function setup(){
  const prev=previousCampaign(),{rows,summary}=read(join(prev.dir,'storm.json'))
  assert.equal(summary.key,prev.key)
  assert.equal(summary.hash,digest(rows))
  const parents=[]
  for(const row of rows){
    const job=prev.jobs.find(t=>t.id===row.id)
    const {seat,config}=job.proof.row
    if(config.races.length!==3||row.actual.result.win||row.actual.rank!==2)continue
    const file=join(prev.dir,'storm',row.id+'.json.gz')
    const {data,log}=packed(file)
    assert.equal(digest([row.key,data,log]),row.link)
    const turn=Math.min(...data.result.outAt.filter((t,k)=>k!==seat&&t!==null))
    if(!Number.isFinite(turn)||!data.events.some(e=>e.stage==='chief'&&e.action.kind==='attack'&&e.round===turn))continue
    const n=data.trace.findIndex(([k,r,a])=>k===seat&&r===turn&&a.kind==='end')+1
    assert.ok(n>0)
    parents.push({id:row.id,turn,n,link:row.link,prefix:digest(data.trace.slice(0,n)),policy:row.policy})
  }
  const plan={revision,previous:prev.plan.previous,storm:prev.key,source:summary.hash,parents}
  const key=digest(plan)
  return {key,plan,jobs:prev.jobs,dir:join(root,'training/mistvale/evolution/outrider',key)}
}
export function regroup(M,ctx,spec,log){
  const first=column(M,ctx,spec.open,log)
  const hold={...ctx,fallback:v=>{
    if(!spec.wait||v.round>=spec.next.launch||(v.bag.tailwind??0)>=spec.next.stock)return ctx.fallback(v)
    let closed=false
    const driver=ctx.fallback(v)
    return {next(s=v){
      if(closed)return {kind:'end'}
      const a=driver.next(s)
      if(a.kind!=='move'&&a.item!=='tailwind')return a
      closed=true
      const action={kind:'end'}
      ctx.notify({round:s.round,action,stage:'rally'})
      return action
    }}
  }}
  const second=column(M,hold,spec.next,log)
  return v=>v.round<spec.next.start?first(v):second(v)
}
const plans=[
  {stock:3,axis:0,wait:true},{stock:4,axis:-2,wait:true},{stock:2,axis:1,wait:true},
  {stock:4,axis:0,wait:false},{stock:3,axis:2,wait:false},{stock:5,axis:1,wait:true}]
export function run({until=1,...options}={}){
  assert.ok(Number.isInteger(until)&&until>0&&until<=plans.length)
  const db=setup()
  const tasks=plans.slice(0,until).flatMap(({stock,axis,wait},index)=>db.plan.parents.map(t=>({
    id:t.id,arm:'regroup-'+index,parent:t.link,policy:{open:t.policy,wait,next:{...t.policy,
      stock,axis,start:t.turn+1,launch:t.turn+stock+2,stop:t.turn+15}}})))
  const set=processTasks(db,tasks,'step-'+until,options,regroup)
  for(const t of set.all){
    const {data}=packed(t.file)
    const p=db.plan.parents.find(r=>r.id===t.task.id)
    assert.equal(digest(data.trace.slice(0,p.n)),p.prefix)
  }
  return set
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  run({...v,until:Number(v.until??1)})
}
