// Independent producers own River and Compass training. Consume only
// completed training batches. Never patch a running trainer or promote.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {stagePath,read,digest} from './mistvale-v13-auto-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {run as confirm} from './mistvale-evolution-compass-river-check.mjs'
import {folder as cycle,frozen as current} from './mistvale-evolution-compass-cycle.mjs'
import {run as contact} from './mistvale-evolution-circuit-games.mjs'
import {run as pilot} from './mistvale-evolution-compass-pilot.mjs'
import {run as fit,frozen as previous,folder} from './mistvale-evolution-compass-repertoire.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home} from './mistvale-evolution-compass-games.mjs'

const revision=version([import.meta.url,...['compass-river-check','compass-cycle','compass-repertoire',
  'compass-pilot','circuit-games'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function report(step,results){
  const {summary}=step
  assert.equal(summary.mode,'adaptive')
  const actual=results.scores.find(t=>t.budget===summary.budget&&t.mode===summary.mode)
  for(const field of ['used','wins','completed','retries'])assert.equal(summary[field],actual[field])
  const best=Math.max(...results.scores.filter(t=>t.budget===summary.budget).map(t=>t.wins))
  return {index:results.index,model:results.planner,key:summary.key,observed:summary.wins,
    best,behind:best-summary.wins,lateStall:results.stalled,distinct:results.block.rescued}
}
export async function follow({lane,first,last,threads=1,verify=false}){
  assert.ok(['search','river'].includes(lane))
  assert.ok(Number.isSafeInteger(first)&&Number.isSafeInteger(last)&&first>=9&&last>=first&&last-first<=12)
  assert.ok([1,2].includes(threads))
  const end=Date.now()+86400000
  for(let index=first;index<=last;index++){
    const dir=join(home,'follow',revision,lane,String(index))
    const wait=async()=>{
      assert.ok(!verify&&Date.now()<end,'Missing upstream training batch')
      await delay(30000)
    }
    let info
    if(lane==='river'){
      while(read(join(river,'status.json')).history.length<index-1||
        !existsSync(join(stagePath(river,index-1),'summary.json')))await wait()
      let result
      for(;;){
        result=await confirm({stage:index,threads,verify,
          progress:(n,total)=>{if(n%8===0||n===total)console.log(JSON.stringify({index,n,total}))}})
        if(!result.pending)break
        await wait()
      }
      info={index,key:result.summary.key,all:result.summary.all,folder:result.folder}
    }else{
      const prior=previous(index-1)
      const plan={revision,index,previous:prior.key,stalled:prior.model.stalled,mode:'adaptive',budget:25000}
      write(dir,'plan',plan,verify)
      console.log(JSON.stringify({dir,...plan}))
      while(!existsSync(join(cycle,String(index),'seal.json')))await wait()
      const reference=current(index)
      await pilot({index,mode:plan.mode,budget:plan.budget,verify})
      await contact({index,threads,verify})
      const run=await pilot({index,mode:plan.mode,budget:plan.budget,verify:true,compare:true})
      await fit(index,verify)
      const state=previous(index)
      const result=read(join(folder,String(index),'summary.json'))
      assert.equal(digest(result),state.key)
      info={...report(run,result),cycle:reference.key,next:state.key}
    }
    write(dir,'summary',info,verify)
    console.log(JSON.stringify({dir,...info}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{lane:{type:'string'},first:{type:'string'},last:{type:'string'},
    threads:{type:'string'},verify:{type:'boolean'}}})
  await follow({...v,first:Number(v.first),last:Number(v.last??v.first),threads:Number(v.threads??1)})
}
