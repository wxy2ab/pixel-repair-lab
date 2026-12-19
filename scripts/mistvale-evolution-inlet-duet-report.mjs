// Reporting only. Development matches expose counts through release.progress.
// Live PID checks are separate from data integrity. Never restart here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {status as upstream} from './mistvale-evolution-inlet-rung-report.mjs'
import {root as quota} from './mistvale-evolution-inlet-quota-study.mjs'
import {root as stance} from './mistvale-evolution-inlet-stance-loop.mjs'
import {root as space} from './mistvale-evolution-inlet-stance-space-train.mjs'
import {root as duet} from './mistvale-evolution-inlet-duet-loop.mjs'
import {root as second} from './mistvale-evolution-inlet-duet-second-loop.mjs'
import {root as recall,report as score,select} from './mistvale-evolution-inlet-duet-recall.mjs'
import {root as guard} from './mistvale-evolution-inlet-duet-guard.mjs'
import {root as caution} from './mistvale-evolution-inlet-duet-caution.mjs'
import {root as survival} from './mistvale-evolution-inlet-duet-survival.mjs'
const eq=assert.deepEqual
const profile=dir=>({running:alive(dir),stop:existsSync(join(dir,'STOP')),
  count:readdirSync(dir).filter(f=>/^closed-\d+\.json$/.test(f)).length})
function read(root){
  const info=profile(root),plan=get(root,'plan')
  eq(plan.split,'search')
  let chain=digest(plan),seal
  for(let j=0;j<info.count;j++){
    const item=get(root,'closed-'+j)
    eq([item.j,item.chain],[j,chain])
    chain=digest(item)
    seal=item
  }
  if(!seal)return info
  const dir=join(root,'map-'+seal.j)
  const ticket=get(dir,'ticket')
  eq([digest(ticket),digest(get(dir,'rows'))],[seal.ticket,seal.rows])
  const source=ticket.m?ticket:get(join(second,'map-'+seal.j),'ticket')
  if(!ticket.m)eq([source.j,digest(source)],[seal.j,ticket.source])
  const result={...info,latest:source.m.i,total:seal.total??seal.diag.total}
  if('later'in seal)result.later=seal.later
  if(seal.diag)result.dry=seal.diag.dry
  return result
}
function openings(){
  const info=profile(quota),pages={}
  eq(get(quota,'plan').split,'search')
  for(let j=1;j<=info.count;j++){
    const item=get(quota,'closed-'+j)
    eq(item.b,j)
    eq(item.rows,digest(get(quota,'rows-'+j)))
    const r=item.cumulative.all
    pages[item.tag]={seats:r.seats,shoal:r.live.prior.wins,choice:r.live.live.wins,
      saved:r.live.live.gain,lost:r.live.live.lost}
  }
  return {...info,pages}
}
function rechecks(){
  if(!existsSync(join(recall,'plan.json')))return {running:false,count:0}
  const info=profile(recall),plan=get(recall,'plan')
  eq([plan.split,plan.source,plan.interval],['search',digest(get(second,'plan')),10])
  const count=readdirSync(recall).filter(f=>/^checked-\d+\.json$/.test(f)).length
  let receipt=digest(plan),latest
  const history=[]
  for(let j=0;j<count*plan.interval;j++){
    const dir=join(second,'map-'+j),ticket=get(dir,'ticket'),data=get(dir,'rows'),seal=get(second,'closed-'+j)
    eq([digest(ticket),digest(data)],[seal.ticket,seal.rows])
    if((j+1)%plan.interval===0){
      const spec=get(join(recall,'before-'+j),'ticket'),trial=get(recall,'checked-'+j)
      eq(spec,{j,receipt,student:digest(ticket.weights),ticket:seal.ticket,cases:select(history)})
      eq([trial.j,trial.key,trial.receipt,trial.stats],[j,digest(spec),receipt,score(trial.rows)])
      eq(trial.rows.map(t=>[t.i,t.seat,t.source,t.old]),spec.cases.map(t=>[t.m.i,t.seat,t.link,t.y]))
      latest={beforeMap:j,...trial.stats}
      receipt=digest(trial)
    }
    for(const row of data)if(row.y.win&&!row.b.win)history.push({...row,m:ticket.m})
    if(history.length>4)history.splice(0,history.length-4)
  }
  return {...info,count,latest}
}
function guarded(){
  const info=profile(guard),plan=get(guard,'plan')
  eq([plan.split,plan.baseline,plan.interval],['search',digest(get(recall,'plan')),10])
  const count=readdirSync(guard).filter(f=>/^checked-\d+\.json$/.test(f)).length
  let receipt=digest(plan),latest
  for(let j=plan.interval-1;j<count*plan.interval;j+=plan.interval){
    const ticket=get(join(guard,'before-'+j),'ticket'),trial=get(guard,'checked-'+j),fixed=get(recall,'checked-'+j)
    eq([ticket.j,ticket.receipt,ticket.before],[j,receipt,digest(fixed)])
    eq([trial.j,trial.receipt,trial.key,trial.stats],[j,receipt,digest(ticket),score(trial.rows)])
    eq(trial.rows.map(r=>[r.i,r.seat,r.fixed,r.old]),fixed.rows.map(r=>[r.i,r.seat,r.now,r.old]))
    latest={beforeMap:j,...trial.stats,rescued:trial.rescued,dropped:trial.dropped}
    receipt=digest(trial)
  }
  return {...info,count,latest}
}
export function report(){
  const old=upstream()
  return {openings:openings(),movement:read(stance),formation:read(space),
    combined:read(duet),alternative:read(second),recall:rechecks(),guard:guarded(),
    caution:read(caution),survival:read(survival),upstream:old}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
