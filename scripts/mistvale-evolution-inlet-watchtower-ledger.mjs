// Immutable snapshots of completed SEARCH reports. Never start a player,
// write an upstream file or count a fallback/alias as another solution.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {analyze} from './mistvale-evolution-inlet-jetty-coverage.mjs'
import {snapshot as jetty} from './mistvale-evolution-inlet-jetty-ledger.mjs'
import {root as series} from './mistvale-evolution-inlet-jetty-series.mjs'
import {root as sprint} from './mistvale-evolution-inlet-jetty-sprint.mjs'
import {root as duels} from './mistvale-evolution-inlet-jetty-duel-match.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as project} from './mistvale-evolution-inlet-watchtower-project-run.mjs'
import {root as scan,reference} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {root as trial,setup,verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {checked,id,stats,target,win} from './mistvale-evolution-inlet-watchtower-ledger-core.mjs'

const revision=version(['mistvale-evolution-inlet-watchtower-ledger.mjs','mistvale-evolution-inlet-watchtower-ledger-core.mjs'])
export const root=join(home,'watchtower-ledger')
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
const paths={series,sprint,duels}

// Coverage reconstructs full traces and verifies the closed source chain.
// Ford stored the suffix alone. Replay the winning commands without policy
// calls to supply the missing zero-repair receipt.
function priorWins(M,report,row,m,out,src){
  for(const {source,arm,link,y,within} of row.later){
    if(!y.win)continue
    const proof={source:'coverage',archive:source,arm,link,within}
    if(source==='ford-flow'){
      const {block,trial,opening,offset,ref}=row.ford
      const file=packed(join(home,source,report.inputs[source],'block-'+block,'trial-'+trial+'.json.gz'))
      eq(digest(file),link)
      const d=join(src,String(m.i))
      const origin=verified(d,digest(get(d,'plan')),m,opening==='base'?null:row.seat,opening)
      eq(origin.link,ref)
      const {trace,result}=file.branches[arm]
      const data={trace:origin.one.data.trace.slice(0,offset).concat(trace),result,hash:y.hash,
        combat:m.config.seed,terrain:m.terrain,repairs:[]}
      const one={data,orders:m.seats.map(()=>[]),calls:m.seats.map(()=>null),observations:[]}
      const receipt=check(M,m,one,row.seat)
      eq([receipt.repairs,receipt.hash,receipt.n],[0,y.hash,y.actions])
      Object.assign(proof,{block,trial,opening,offset,ref,receipt:digest(receipt)})
    }
    win(out,m,row.seat,y,proof)
  }
}
function previous(p,limit){
  const {summary,rows}=jetty(limit?.jobs)
  const archive=analyze(6)
  eq([digest(archive.report),archive.report.proof.variety,summary.split],[summary.prior,p.plan.chain,'search'])
  const M=native(),targets=new Map()
  for(const row of rows){
    const {seat}=row,m=p.plan.maps.find(t=>t.i===row.i)
    const t=archive.rows.find(a=>id(a)===id(row))
    eq([t.terrain,row.terrain,row.prior,row.base],[m.terrain,m.terrain,t.solved,t.original.find(a=>a.arm==='base').y])
    const out=target(m,seat,'fixed',row.base)
    priorWins(M,archive.report,t,m,out,p.src)
    eq(!!out.wins.length,row.prior)
    for(const {y,proofs} of row.wins)for(const {source,k,link} of proofs){
      const dir=paths[source]
      // jetty() has also checked each fork request against the exact parent.
      const item=source==='duels'&&k!=='duel'
        ?packed(join(dir,'forks',[row.i,seat,k].join('-')+'.json.gz'))
        :verified(dir,summary.jobs[source].key,m,seat,k)
      checked(m,seat,item,link,y)
      win(out,m,seat,y,{source:'jetty',archive:source,arm:k,link})
    }
    targets.set(id(row),out)
  }
  eq([...targets.keys()].sort(),p.plan.rows.filter(t=>t.empty).map(id).sort())
  eq(stats([...targets.values()]).solved,summary.stats.recovered)
  return {targets,stage:{coverage:summary.prior,jobs:summary.jobs,hash:digest(summary)}}
}

function sourceCase(old,p,q){
  const {i,k,seat}=q
  const stage=old.find(t=>t.rows.some(r=>r.i===i))
  if(stage){
    const j=stage.rows.findIndex(r=>id(r)===id(q))
    return {m:stage.plan.maps.find(t=>t.i===i),row:stage.rows[j],item:artifact(stage,j,k)}
  }
  const r=p.plan.rows.find(t=>id(t)===id(q)),d=join(p.src,String(i))
  const m=p.plan.maps.find(t=>t.i===i),row=get(d,'rows')[seat]
  eq(digest(row),r.original)
  return {m,row,item:verified(d,r.folder,m,k==='base'?null:seat,k)}
}
function projects(p,targets,limit){
  const plan=get(project,'plan'),key=digest(plan)
  eq([plan.split,plan.revision],['search',basename(project)])
  const closed=limit?limit.closed:has(project,'summary')
  const old=stages(184,210),inputs=[],attempts=[]
  for(const [j,q] of plan.cases.entries()){
    const {seat,k,i,before,empty,source}=q
    const {m,row,item}=sourceCase(old,p,q)
    const origin=checked(m,seat,item,source,before)
    eq([i,row.seat,q.terrain,before,source,q.controls,empty],
      [m.i,seat,m.terrain,row.results[k],row.links[k],row.results,Object.values(row.results).every(t=>!t.win)])
    let out=targets.get(id(q))
    if(empty&&!out){
      assert.ok(!p.plan.maps.some(t=>t.i===i||t.terrain===m.terrain))
      out=target(m,seat,'extra',row.results.base)
      targets.set(id(out),out)
    }
    eq(!!out,empty)
    let once
    for(const mode of ['once','finish']){
      const name='case-'+j+'-'+mode
      if(limit?!limit.inputs.some(t=>t.name===name):!has(project,name))break
      const r=get(project,name),arm=k+'-'+mode
      eq([r.j,r.i,r.seat,r.k,r.mode,r.empty,r.origin,r.before,r.repairs],[j,i,seat,k,mode,empty,source,before,0])
      const pack=verified(project,key,m,seat,arm),a=checked(m,seat,pack,r.link,r.after)
      const changes=pack.one.orders[seat].filter(t=>t.stage==='command/watchtower-project')
      const prefix=changes[0]?.offset??origin.trace.length
      eq([r.changes,r.prefix,r.prefixHash,r.converted],[changes,prefix,digest(a.trace.slice(0,prefix)),!before.win&&r.after.win])
      eq(a.trace.slice(0,prefix),origin.trace.slice(0,prefix))
      for(const z of changes)eq(a.trace[z.offset],[seat,z.round,z.action])
      if(!changes.length)eq(r.after,before)
      if(mode==='once'){
        assert.ok(changes.length<=1)
        once=r
      }else eq([prefix,changes[0].action],[once.prefix,once.changes[0].action])
      inputs.push({name,hash:digest(r)})
      attempts.push(r)
      if(empty&&r.after.win)win(out,m,seat,r.after,{source:'project',j,arm,link:r.link,origin:source,prefix})
      if(r.after.win||!changes.length)break
    }
  }
  if(closed){
    const s=get(project,'summary')
    eq([s.plan,s.rows,s.games,s.repairs,get(project,'rows')],[key,digest(attempts),inputs.length,0,attempts])
  }
  return {revision:plan.revision,key,inputs,closed,empty:attempts.filter(t=>t.empty).length}
}

function trials({plan,p,key},targets,limit){
  const inputs=[],branches=[],pages=[]
  for(const [j,m] of plan.maps.entries()){
    const ready=m.seats.filter(s=>{
      const name='seat-'+m.i+'-'+s
      return limit?limit.inputs.some(t=>t.name===name):has(trial,name)
    })
    if(!ready.length)continue
    const z=get(scan,'map-'+j)
    eq([z.key,z.batch.map(t=>[t.i,t.seat])],[plan.source,m.seats.map(s=>[m.i,s])])
    for(const seat of ready){
      const name='seat-'+m.i+'-'+seat,r=get(trial,name),t=z.batch.find(a=>a.seat===seat)
      const q=p.plan.rows.find(a=>id(a)===id(t)),out=targets.get(id(t))
      const {link,arm,y,data}=reference(p,m,q)
      eq([r.key,r.i,r.seat,r.players,r.empty,r.arm,r.first,r.results.shoal,r.links.shoal],
        [key,m.i,seat,m.players,q.empty,arm,t.first,y,link])
      eq([t.link,t.arm,t.empty,t.y,!!out],[link,arm,q.empty,y,q.empty])
      const origin=verified(join(p.src,String(m.i)),q.folder,m,arm==='base'?null:seat,arm)
      checked(m,seat,origin,link,y)
      const from={},results={shoal:y},links={shoal:link},first=t.first
      for(const style of plan.styles){
        const a=first&&action(first,style)
        const alias=a&&Object.keys(from).find(k=>first.picks[k]===first.picks[style])
        if(!a||alias){
          const k=alias||'shoal'
          from[style]=k;results[style]=results[k];links[style]=links[k]
          continue
        }
        const item=verified(trial,key,m,seat,style)
        const result=r.results[style],other=checked(m,seat,item,r.links[style],result)
        verifyPrefix(data,other,seat,first,a)
        const {offset,...event}=first
        const changes=item.one.orders[seat].filter(z=>z.stage==='command/watchtower')
        eq(changes.map(t=>[t.why,t.offset,t.event,t.action]),[[style,offset,event,a]])
        from[style]=style;results[style]=result;links[style]=item.link
        branches.push({empty:q.empty})
        if(q.empty&&result.win)win(out,m,seat,result,{source:'trial',arm:style,link:item.link,origin:link,prefix:offset})
      }
      eq([r.from,r.results,r.links],[from,results,links])
      inputs.push({name,hash:digest(r)})
      ;(pages[Math.floor(j/6)]??=[]).push(r)
    }
  }
  const seals=[]
  for(const [b,batch] of pages.entries()){
    if(!batch||batch.length!==18)continue
    if(limit?!limit.seals.some(t=>t.b===b):!has(trial,'closed-'+b))continue
    const s=get(trial,'closed-'+b),rs=get(trial,'rows-'+b)
    eq([s.key,s.b,s.hash],[key,b,digest(rs)])
    const hashes=xs=>xs.map(t=>digest(t)).sort()
    eq(hashes(rs),hashes(batch))
    seals.push({b,hash:digest(s)})
  }
  return {revision:plan.revision,key,inputs,seals,physical:branches.length,empty:branches.filter(t=>t.empty).length}
}
export function snapshot(limit){
  const spec=setup()
  eq([spec.plan.split,get(trial,'plan')],['search',spec.plan])
  const {targets,stage}=previous(spec.p,limit?.jetty)
  const inputs={jetty:stage,project:projects(spec.p,targets,limit?.project),trial:trials(spec,targets,limit?.trial)}
  if(limit)eq(inputs,limit)
  const rows=[...targets.values()],maps=[...Map.groupBy(rows,t=>t.i)].map(([i,batch])=>({
    i,terrain:batch[0].terrain,scope:batch[0].scope,solved:batch.filter(t=>t.wins.length).map(t=>t.seat),
    pending:batch.filter(t=>!t.wins.length).map(t=>t.seat)
  }))
  const summary={revision,split:'search',inputs,rows:digest(rows),maps:digest(maps),
    fixed:stats(rows.filter(t=>t.scope==='fixed')),extra:stats(rows.filter(t=>t.scope==='extra')),all:stats(rows)}
  return {rows,maps,summary}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [mode='--status',key]=process.argv.slice(2),verify=mode==='--verify'
  assert.ok(['--status','--write','--verify'].includes(mode))
  if(verify)assert.match(key,/^[0-9a-f]{64}$/)
  const {rows,maps,summary}=snapshot(verify?get(join(root,key),'summary').inputs:null)
  const hash=digest(summary),dir=join(root,hash)
  if(verify)eq(hash,key)
  if(mode!=='--status'){
    save(dir,'rows',rows,verify);save(dir,'maps',maps,verify);save(dir,'summary',summary,verify)
  }
  const {inputs,fixed,extra,all}=summary
  console.log(JSON.stringify({hash,project:inputs.project.inputs.length,trial:inputs.trial.inputs.length,fixed,extra,all}))
}
