// Isolate the cost or benefit of discarding the current command queue.
// Use the exact frozen pilot, including its trigger, eight-check limit and
// driver=null. Change only the order returned at the intervention.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {dir as ledger} from './mistvale-evolution-pressure-ledger.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {pilot} from './mistvale-evolution-pressure-policy.mjs'
import {observe} from './mistvale-evolution-pressure-audit.mjs'

const revision=version([import.meta.url,...['pressure-games','pressure-policy','pressure-audit',
  'pressure-fit','pressure-ledger','rendezvous-play','adaptive-driver','reactive-format',
  'known-forts','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function reset(M,ctx,model,controller=pilot){
  let pending=null,requested=false,closed=false
  const memory=ctx.memory
  const start=controller(M,{...ctx,fallback(v){
    assert.equal(ctx.memory,memory)
    if(requested){
      assert.equal(pending,null)
      requested=false
      closed=true
    }
    return ctx.fallback(v)
  },notify(e){
    assert.equal(e.stage,'pressure')
    assert.ok(!closed&&!pending&&!requested)
    assert.equal(e.original.kind,'move')
    assert.equal(e.action.id,e.original.id)
    pending=e
  }},model)
  return initial=>{
    const driver=start(initial)
    return {next(v=initial){
      const order=driver.next(v)
      if(!pending)return order
      const {original,action,...event}=pending
      assert.deepEqual(order,action)
      pending=null
      requested=true
      ctx.notify({...event,stage:'reset',original,action:original,alternative:action})
      return original
    }}
  }
}

const label=t=>t.i+'-'+t.seat
export function selected(rows,records){
  const wins=rows.filter(r=>!r.results.control.win&&r.results.trial.win).map(label)
  const losses=rows.filter(r=>r.results.control.win&&!r.results.trial.win).map(label)
  const best=records.map(t=>t.id)
  const ids=[...new Set([...wins,...losses,...best])]
  assert.equal(new Set(rows.map(label)).size,rows.length)
  assert.ok(ids.every(id=>rows.some(r=>label(r)===id)))
  return {wins,losses,best,ids}
}
function prepare(){
  const group='search-3',db=trials.readTrial(group,'divert')
  const get=k=>read(join(ledger,group,k+'.json'))
  const sealed=get('plan'),summary=get('summary'),records=get('accepted')
  assert.equal(digest(sealed),summary.plan)
  assert.equal(summary.hash,digest(records))
  assert.equal(sealed.source,db.summary.hash)
  const forecast=frozen()
  assert.equal(sealed.forecast,forecast.key)
  assert.deepEqual(records.map(t=>t.best.link),sealed.jobs)
  for(const t of records){
    const row=db.rows[t.best.j]
    assert.equal(label(row),t.id)
    assert.equal(t.best.link,row.link)
    assert.deepEqual(t.best.result,row.results.trial)
  }
  const cohort=selected(db.rows,records)
  assert.deepEqual([cohort.wins.length,cohort.losses.length,cohort.best.length],[4,4,4])
  const jobs=cohort.ids.map(id=>{
    const row=db.rows.find(r=>label(r)===id),job=db.jobs[row.j]
    const saved=trials.unpack(job)
    assert.deepEqual(row,saved.row)
    assert.equal(saved.data.events.length,1)
    assert.equal(saved.data.events[0].stage,'pressure')
    return {id,row,job,variant:saved.data}
  })
  const plan={revision,cohort,group,source:db.summary.hash,ledger:summary.hash,forecast:forecast.key,
    policy:digest(db.policy),jobs:jobs.map(({id,row,job})=>[id,job.key,row.link])}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/pressure-reset',key)
  return {key,dir,plan,jobs,model:forecast.model,policy:db.policy}
}

export function comparePrefix(seat,base,variant,resetGame){
  const [a]=variant.events,[b]=resetGame.events
  assert.equal(resetGame.events.length,1)
  assert.equal(a.stage,'pressure')
  assert.deepEqual(b,{...a,stage:'reset',action:a.original,alternative:a.action})
  const {offset,round,original,action}=a
  assert.notDeepEqual(original,action)
  assert.deepEqual(base.trace[offset],[seat,round,original])
  assert.deepEqual(variant.trace[offset],[seat,round,action])
  assert.deepEqual(variant.trace.slice(0,offset),base.trace.slice(0,offset))
  assert.deepEqual(resetGame.trace.slice(0,offset+1),base.trace.slice(0,offset+1))
  for(const game of [base,variant,resetGame]){
    assert.equal(game.hash,traceHash(game.trace))
    assert.equal(game.combat,base.combat)
    assert.equal(game.terrain,base.terrain)
  }
  return {offset,round,hash:traceHash(base.trace.slice(0,offset+1)),original,action}
}
function delta(a,b,start){
  for(let i=start;i<Math.max(a.length,b.length);i++){
    if(JSON.stringify(a[i])!==JSON.stringify(b[i]))return {offset:i,control:a[i]??null,reset:b[i]??null}
  }
  return null
}
function build(M,{id,row,job,variant},game,link){
  const {base,proof}=job,{seat}=row
  const trigger=comparePrefix(seat,base,variant,game)
  const outcomes={control:row.results.control,reset:check(job,game),divert:row.results.trial}
  const window={}
  for(const [k,data] of Object.entries({control:base,reset:game,divert:variant})){
    const e=variant.events[0]
    const actions=[]
    for(const [owner,round,a] of data.trace.slice(e.offset)){
      if(owner!==seat||round!==e.round)break
      actions.push(a)
    }
    const state=observe(M,proof,data,e)
    assert.ok(actions.length>0)
    window[k]={...state,actions}
  }
  const {control,reset,divert}=outcomes
  const same=reset.hash===control.hash
  if(same)assert.deepEqual(reset,control)
  const difference=delta(base.trace,game.trace,trigger.offset+1)
  assert.equal(difference===null,same)
  return {id,j:row.j,players:row.players,link,outcomes,trigger,window,difference,
    same,sameDivert:reset.hash===divert.hash,settled:reset.winner===divert.winner&&reset.timeout===divert.timeout}
}
export function summarize(rows,cohort){
  const count=f=>rows.filter(f).length
  const changes=(a,b)=>({
    won:rows.filter(t=>!t.outcomes[a].win&&t.outcomes[b].win).map(t=>t.id),
    lost:rows.filter(t=>t.outcomes[a].win&&!t.outcomes[b].win).map(t=>t.id)})
  const groups={}
  for(const [k,ids] of Object.entries(cohort)){
    const group=rows.filter(t=>ids.includes(t.id))
    assert.equal(group.length,ids.length)
    groups[k]={n:group.length,control:group.filter(t=>t.outcomes.control.win).length,
      reset:group.filter(t=>t.outcomes.reset.win).length,divert:group.filter(t=>t.outcomes.divert.win).length,
      identicalControl:group.filter(t=>t.same).length}
  }
  return {n:rows.length,groups,resetVsControl:changes('control','reset'),
    divertVsControl:changes('control','divert'),divertVsReset:changes('reset','divert'),
    identicalControl:count(t=>t.same),identicalDivert:count(t=>t.sameDivert),
    sameWinnerAsDivert:count(t=>t.settled)}
}

export function run({verify=false,repeat=false}={}){
  assert.ok(isMainThread&&!(verify&&repeat))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,plan,jobs,key,model,policy}=prepare()
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,sealed)
  console.log(JSON.stringify({dir,cohort:plan.cohort}))
  const rows=[],M=runtime(),undo=installKnownForts(M)
  try{
    for(const task of jobs){
      const {id,job}=task,path=join(dir,'games',id+'.json.gz')
      if(sealed)assert.ok(existsSync(path))
      if(repeat||!existsSync(path)){
        const choose=shared(policy)
        const game=match(M,job.proof,ctx=>reset(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},model))
        comparePrefix(task.row.seat,job.base,task.variant,game)
        const link=digest([key,id,game])
        if(repeat)assert.equal(link,packed(path).link)
        else compress(path,{game,link})
      }
      const {game,link}=packed(path)
      assert.equal(link,digest([key,id,game]))
      const t=build(M,task,game,link)
      rows.push(t)
      console.log(id,...['control','reset','divert'].map(k=>+t.outcomes[k].win),t.same?'identical':'changed')
    }
  }finally{undo()}
  const summary={key,hash:digest(rows),...summarize(rows,plan.cohort)}
  write(dir,'rows',rows,sealed)
  write(dir,'summary',summary,sealed)
  if(repeat)write(dir,'repeat',{key,hash:summary.hash,links:rows.map(t=>t.link)})
  console.log(JSON.stringify(summary))
  return {dir,plan,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}})
  run(v)
}
