// Read committed SEARCH records. A running worker can have completed
// individual seats of a block without having trained on those seats yet.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as budget} from './mistvale-evolution-inlet-splice-budget.mjs'
import {root as cut} from './mistvale-evolution-inlet-splice-cut.mjs'
import {root as lab} from './mistvale-evolution-inlet-splice-lab.mjs'
import {root as forward} from './mistvale-evolution-inlet-splice-forward.mjs'
import {root as series} from './mistvale-evolution-inlet-splice-timing-series.mjs'
import {result} from './mistvale-evolution-inlet-splice-plan.mjs'
import {report as upstream} from './mistvale-evolution-inlet-duet-report.mjs'
const eq=assert.deepEqual
function summary(root){
  const p=get(root,'plan'),step=p.size??1,first=p.begin??0
  eq(p.split,'search')
  const count=readdirSync(root).filter(t=>/^closed-\d+\.json$/.test(t)).length
  let chain=digest(p),last
  for(let i=0;i<count;i++){
    const j=first+i*step
    const s=get(root,'closed-'+(j+step-1))
    eq([s.chain,s.j??s.first],[chain,j])
    chain=digest(s);last=s
  }
  const data={running:alive(root),stop:existsSync(join(root,'STOP')),maps:count*step}
  if(last&&root!==cut){
    const dir=join(root,root===lab?'block-'+last.first:'map-'+last.j),key=root===budget?'picks':'rows'
    eq([digest(get(dir,'ticket')),digest(get(dir,key))],[last.ticket,last[key]])
  }
  if(root===forward||root===series)return {...data,stats:last?.stats,afterWarmup:last?.forward}
  if(root!==lab)return {...data,total:last?.full,afterWarmup:last?.later}
  const dir=join(root,'block-'+data.maps),pending=[]
  if(existsSync(join(dir,'ticket.json'))){
    const ticket=get(dir,'ticket')
    eq([ticket.chain,ticket.first],[chain,data.maps])
    for(const [i,job] of ticket.jobs){
      const d=join(dir,i+'-'+job.seat)
      if(!existsSync(join(d,'row.json')))break
      const key=get(d,'ticket'),row=get(d,'row')
      eq([key.job,key.chain,row.key,row.i,row.seat,row.end],
        [job,digest(ticket),digest(key),i,job.seat,result(job,row.attempts)])
      pending.push(row)
    }
    data.inProgress={planned:ticket.jobs.length,done:pending.length,trials:pending.reduce((s,r)=>s+r.attempts.length,0),
      changed:pending.filter(r=>r.end.changed).map(r=>[r.i,r.seat,r.mode,r.end.y.rounds,r.end.y.losses])}
  }
  return {...data,total:last?.total,dry:last?.dry}
}
export function report(){
  const earlier=upstream()
  return {budget:summary(budget),cut:summary(cut),lab:summary(lab),forward:summary(forward),series:summary(series),
    duet:earlier.alternative,development:earlier.upstream.development}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
