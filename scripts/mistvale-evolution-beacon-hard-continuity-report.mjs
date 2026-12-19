// One immutable training diagnostic. No update to the cumulative recovery
// ledger unless an independent, from-scratch victory proof exists.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-beacon-hard-transfer.mjs'
import {previous,different} from './mistvale-evolution-beacon-hard-continuity.mjs'
import {run as tail} from './mistvale-evolution-beacon-hard-tail.mjs'
const revision=version([import.meta.url,...['beacon-hard-tail','beacon-hard-carry',
  'beacon-hard-continuity'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function paired(rows,a,b){
  const pairs=rows.map(t=>[t.games[a],t.games[b]])
  const values=f=>pairs.filter(([x,y])=>f(x,y)).length
  return {a,b,n:pairs.length,different:values((x,y)=>x.hash!==y.hash),
    wins:values((x,y)=>x.win&&!y.win),regress:values((x,y)=>!x.win&&y.win),
    rankUp:values((x,y)=>x.rank<y.rank),rankDown:values((x,y)=>x.rank>y.rank),
    longer:values((x,y)=>x.survived>y.survived),shorter:values((x,y)=>x.survived<y.survived)}
}
function record(group,id,arm){
  const i=group.all.findIndex(t=>t.job.id===id&&t.task.arm===arm)
  assert.ok(i>=0)
  const entry=group.all[i],row=group.rows[i],{key,file}=entry
  const {data,log,link}=packed(file)
  assert.equal(link,row.link)
  assert.equal(link,digest([key,data,log]))
  assert.equal(traceHash(data.trace),data.hash)
  assert.equal(row.actual.result.hash,data.hash)
  const {rank,survived,result}=row.actual
  const first=data.events.find(t=>t.stage==='beacon')
  return {data,receipt:{key,link,file:relative(root,file).replaceAll('\\','/'),
    round:entry.task.start,hash:data.hash,rank,survived,win:result.win,losses:result.losses,timeout:result.timeout,
    extra:log.length,first:first?.offset??null,at:first?.round??null,releases:row.releases??[]}}
}
export async function report(verify=false){
  const late=await tail({verify:true}),carry=late.db.first,control=late.db.control,baseline=control.transfer
  const rows=control.summary.eligible.map(id=>{
    const recordFor=(group,name)=>record(group,id,name)
    const root=recordFor(control,'undisturbed')
    const {seat}=control.all.find(t=>t.job.id===id).job.proof.row
    const games={parent:root.receipt},logs={parent:root.data}
    for(const [group,arms] of [[baseline,['sale','line']],[carry,carry.db.plan.arms],[late,late.db.plan.arms]]){
      for(const arm of arms){
        const r=recordFor(group,arm),split=different(root.data.trace,r.data.trace)
        if(!split)assert.deepEqual(r.data.result,root.data.result)
        if(arm.startsWith('carry-')||arm.startsWith('late-')){
          // The intervention can theoretically duplicate an old order,
          // so only require the actual split to be at or after insertion.
          if(r.receipt.first===null)assert.equal(split,null)
          else if(split)assert.ok(split.offset>=r.receipt.first)
        }
        games[arm]={...r.receipt,split}
        logs[arm]=r.data
      }
    }
    const first=games['cut-none'].split
    const window=d=>d.trace.filter(([k,r])=>k===seat&&r===first?.before?.[1]).map(t=>t[2])
    const cut=first?{original:window(root.data),cut:window(logs['cut-none'])}:null
    const unique=new Set(Object.values(games).map(t=>t.hash)).size
    return {id,seat,unique,games,cut}
  })
  const pairs=[paired(rows,'cut-none','parent')]
  for(const arm of ['sale','line']){
    const keep='carry-'+arm,cut='cut-'+arm,last='late-'+arm
    pairs.push(paired(rows,keep,cut),paired(rows,keep,'parent'),paired(rows,last,'parent'),
      paired(rows,last,keep),paired(rows,cut,arm))
  }
  const sources=[control,carry,late].map(t=>({key:t.db.key,hash:t.summary.hash,n:t.summary.n}))
  const wins=rows.flatMap(t=>Object.entries(t.games).filter(([,r])=>r.win).map(([arm,r])=>[t.id,arm,r.link]))
  const summary={previous,revision,sources,rows:digest(rows),pairs,wins,
    nativeGames:sources.reduce((n,t)=>n+t.n,0),uniqueIncludingPrior:rows.reduce((n,t)=>n+t.unique,0),
    checked:control.rows.reduce((n,r)=>n+r.actual.result.actions,0)}
  const key=digest(summary),dir=join(home,'continuity-report',key)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,n:summary.nativeGames,wins,checked:summary.checked,unique:summary.uniqueIncludingPrior}))
  return {rows,summary,dir,key}
}
if(import.meta.main)await report(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
