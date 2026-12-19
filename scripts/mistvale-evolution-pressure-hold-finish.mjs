// Only the original search-3 cohort. One synchronous player, no
// background workers. A reused suffix requires identical full prefixes
// through the enemy reply and identical policy state for the next turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {equivalent} from './mistvale-evolution-pressure-hold-reuse.mjs'
import {source,original,compare,window,trial,stats} from './mistvale-evolution-pressure-hold-games.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['pressure-hold','pressure-hold-games','pressure-hold-reuse','pressure-policy',
    'adaptive-driver','reactive-format','fork-play','runtime','known-forts','rank-cache']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
export function setup(){
  const db=source()
  const rows=read(join(db.dir,'rows.json')),summary=read(join(db.dir,'summary.json'))
  assert.equal(summary.key,db.key)
  assert.deepEqual(read(join(db.dir,'plan.json')),db.plan)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(summary.stats,stats(rows))
  assert.deepEqual(rows.map(t=>t.j),db.jobs.map(t=>t.j))
  assert.deepEqual(summary.changed,rows.filter(r=>!r.evidence.unchanged).map(t=>t.j))
  assert.ok(summary.changed.length<=45)
  const jobs=db.jobs.map((job,i)=>{
    const row=rows[i]
    assert.equal(row.source,job.link)
    const {data,link}=packed(job.output)
    assert.equal(link,row.link)
    assert.equal(link,digest([job.token,data]))
    assert.deepEqual(row.evidence,compare(original(job),data,row.seat))
    return {...job,unchanged:row.evidence.unchanged,part:data,partLink:link}
  })
  const plan={revision,parent:db.key,hash:summary.hash,changed:summary.changed,model:frozen().key,
    tasks:jobs.map(t=>[t.j,t.link,t.partLink,t.unchanged])}
  const key=digest(plan),dir=join(db.dir,'finish',key)
  for(const job of jobs){
    job.token=digest([key,job.j,job.partLink])
    job.output=join(dir,'games',job.j+'.json.gz')
  }
  return {jobs,key,dir,plan,policy:db.policy}
}
export function validate(part,data,seat){
  assert.deepEqual([data.terrain,data.combat,data.events],[part.terrain,part.combat,part.events])
  assert.deepEqual(window(data.trace,part.events[0],seat),part.trace)
  assert.equal(data.hash,traceHash(data.trace))
  assert.ok(data.result)
  if(part.result){
    assert.deepEqual(data.result,part.result)
    assert.deepEqual(data.trace,part.trace)
  }else{
    assert.deepEqual(data.trace[part.trace.length].slice(0,2),part.until)
  }
}
export function reuse(unchanged,proof){
  if(!unchanged){
    assert.equal(proof,null)
    return false
  }
  assert.ok(proof?.steps>0)
  if(proof.equal)assert.equal(proof.memory[0],proof.memory[1])
  return !!proof.equal
}
function execute(M,job,model,policy){
  const {unchanged,old,part}=job
  const proof=unchanged?equivalent(M,job,model,policy,part):null
  const reused=reuse(unchanged,proof)
  const data=reused?original(job):trial(M,job,model,policy,true)
  if(!reused)assert.deepEqual(data.log,part.log)
  validate(part,data,old.seat)
  const body={proof,reused,data}
  return {link:digest([job.token,body]),...body}
}
export function audit(job){
  const {old,part,partLink,token,unchanged,id,j}=job
  const {link,...body}=packed(job.output)
  const {proof,reused,data}=body
  assert.equal(link,digest([token,body]))
  assert.equal(reused,reuse(unchanged,proof))
  if(reused)assert.deepEqual(data,original(job))
  else assert.deepEqual(data.log,part.log)
  const {seat,results}=old
  validate(part,data,seat)
  const before=results.trial,after=terminal(data,seat)
  if(reused)assert.deepEqual(after,before)
  return {j,id,seat,link,source:job.link,part:partLink,reused,proof,
    control:results.control,before,after,swung:+after.win-Number(before.win)}
}
export function summarize(rows){
  const count=f=>rows.filter(f).length
  return {count:rows.length,reused:count(r=>r.reused),rerun:count(r=>!r.reused),
    control:count(t=>t.control.win),before:count(t=>t.before.win),after:count(t=>t.after.win),
    won:rows.filter(r=>r.swung>0).map(r=>r.j),lost:rows.filter(r=>r.swung<0).map(r=>r.j),
    memoryExceptions:rows.filter(r=>r.proof&&!r.proof.equal).map(r=>r.j)}
}
export function run({verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,jobs,plan,policy}=setup()
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const M=runtime(),{model}=frozen()
  installKnownForts(M)
  if(!repeat&&!verify)installRankCache(M)
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    console.log(JSON.stringify({dir,tasks:jobs.length,changed:plan.changed.length}))
    let done=0,played=0
    for(const job of jobs){
      if(!sealed&&!existsSync(job.output)){
        const d=execute(M,job,model,policy)
        if(!d.reused)assert.ok(++played<=45)
        compress(job.output,d)
      }
      const r=audit(job)
      if(repeat&&r.swung>0){
        const replay=execute(M,job,model,policy)
        assert.equal(replay.link,r.link)
        console.log('confirmed',job.j)
      }
      if(!sealed)console.log(++done,job.j,r.reused?'reused':'played',r.swung,r.after.rounds)
    }
    const rows=jobs.map(audit)
    const summary={key,hash:digest(rows),stats:summarize(rows)}
    assert.ok(summary.stats.rerun<=45)
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {rows,summary,dir}
  }finally{release()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
