// Four post-selected hard-training wins. This is a mechanism ablation,
// not an independent estimate of a win rate. No trace enters a live player.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {compileFunction} from 'node:vm'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {linePlan} from './mistvale-evolution-duty-line.mjs'
import {lineStrike} from './mistvale-evolution-duty-support.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'
import {dir as prefixes,inspect as inspectPrefix} from './mistvale-evolution-duty-prefix.mjs'
import {dir as duties} from './mistvale-evolution-duty-games.mjs'

const revision=digest([basename(trials.dir),basename(prefixes),version([import.meta.url,
  'mistvale-evolution-duty-first.mjs','mistvale-evolution-duty-line.mjs','mistvale-evolution-duty-roster.mjs',
  'mistvale-evolution-duty-support.mjs','mistvale-evolution-contact-field.mjs','mistvale-evolution-fork-push.mjs',
  'mistvale-evolution-rendezvous-play.mjs','mistvale-evolution-known-forts.mjs'])])
export const dir=join(duties,'placebo',revision)
const arms=['one','rear','guard','pair']
const method={
  selection:'Four hard maps on which first recovered a prior loss. Selected on outcomes. No validation or causal generalization.',
  one:'Existing independently checked one-command prefix. On all four maps this is one rear move.',
  rear:'Only proposed rear movements. No intervention if the plan holds the rear still.',
  guard:'Only proposed guard moves. Check the unmodified public board and known legal path again. No substitute when unavailable. The gun is not moved by this intervention, so a formation is not guaranteed.',
  pair:'Both movements and the original line strikes. No directed medic or harrier follow-up.',
  protocol:'On each arm the ordinary driver takes over immediately on the resulting board. It may still move, attack or support with any unit. Retain the firstDuty opening, five-turn window and memory of the last proposed pair even if a motion is omitted. Plan from this arm only, on stream zero, no replay lookahead. All effects include all downstream replanning and changes to the sequence of combat rolls.'
}

// Filter only after the original planner validated the proposal and stored
// its clock and memory. A guard must have a legal route without the gun move.
export function restrict(M,v,plan,arm){
  assert.ok(['rear','guard','pair'].includes(arm))
  assert.notEqual(plan.guard,plan.gun)
  assert.equal(plan.actions.at(-1).id,plan.guard)
  if(arm==='pair')return plan
  const id=arm==='guard'?plan.guard:plan.gun
  let action=plan.actions.find(a=>a.id===id)
  if(arm==='guard'){
    const s=M.v4Visible(v),map=M.mapOf(s)
    const moves=landings(M,s,id,{root:true})
    const valid=moves.some(p=>!p.hold&&!p.z&&!p.special&&M.distance(p,action)===0&&
      (map.layers?.[0]??map).tiles[p.y][p.x]!=='w')
    if(!valid||!allowed(M,v,action))action=null
  }
  return {...plan,actions:action?[action]:[]}
}

// Compile the existing self-contained firstDuty driver with its native
// dependencies. The only insertion is at the boundary between planning
// and dispatch. Do not modify any module, controller or shared global.
const anchor='    let driver,cursor=0'
const source=firstDuty.toString().replaceAll('\r\n','\n')
assert.equal(source.split(anchor).length,2,'firstDuty dispatch changed')
const body=source.replace(anchor,'    if(plan)plan=filter(live,plan,opening)\n'+anchor)
const bind=compileFunction("'use strict';return ("+body+")",
  ['watch','sighting','frontDesign','frontPredict','allowed','roster','linePlan','lineStrike','followLine','filter'])
const none=()=>null
export function player(M,ctx,model,arm,record=()=>{}){
  assert.ok(['rear','guard','pair'].includes(arm))
  function filter(live,plan,opening){
    const chosen=restrict(M,live,plan,arm)
    record({round:live.round,opening,gun:plan.gun,guard:plan.guard,
      proposal:plan.actions,chosen:chosen.actions})
    return chosen
  }
  const driver=bind(watch,sighting,frontDesign,frontPredict,allowed,roster,linePlan,
    arm==='pair'?lineStrike:none,none,filter)
  return driver(M,{...ctx,fallback:v=>ctx.fallback(v,()=>0)},model,'first')
}

function inputs(){
  const db=trials.readTrial('hard','first')
  assert.equal(db.policy,null)
  const json=k=>read(join(prefixes,k+'.json'))
  const plan=json('plan'),summary=json('summary'),rows=json('rows')
  assert.equal(summary.plan,digest(plan))
  assert.equal(plan.source,digest(db.summary))
  assert.equal(plan.revision,basename(prefixes))
  assert.equal(summary.rows,digest(rows))
  assert.equal(summary.confirmed,digest(json('confirmed')))
  assert.deepEqual(plan.tasks.map(t=>t.id),db.summary.won)
  const {model,seal}=teamModel()
  assert.deepEqual(seal,db.plan.model)
  const winners=plan.tasks.map(({id,j,link})=>{
    const job=db.jobs[j],{data:original,row}=trials.unpack(job)
    assert.deepEqual(row,db.rows[j])
    assert.ok(row.results.trial.win&&!row.results.control.win)
    assert.equal(job.id,id)
    assert.equal(link,row.link)
    assert.equal(original.events[0].stage,'rear')
    const token=digest([summary.plan,id,1])
    const one=packed(join(prefixes,'games',id+'-1.json.gz'))
    assert.equal(one.link,digest([token,one.data]))
    assert.deepEqual({id,k:1,labels:rows.find(t=>t.id===id&&t.k===1).labels,link:one.link,
      ...inspectPrefix(job,original,one.data,1)},rows.find(t=>t.id===id&&t.k===1))
    return {id,job,original,row,one}
  })
  assert.equal(winners.length,4)
  const manifest={revision,model:seal,source:digest(db.summary),prefix:digest(summary),arms,method,
    tasks:winners.map(t=>({id:t.id,link:t.row.link,one:t.one.link}))}
  return {model,winners,manifest,key:digest(manifest)}
}

function play(M,proof,model,arm){
  const attempts=[]
  const data=match(M,proof,ctx=>player(M,ctx,model,arm,p=>attempts.push(p)))
  return JSON.parse(JSON.stringify({data,attempts}))
}
export function validate(w,arm,trial){
  const {original,job,id}=w,{data,attempts}=trial
  const result=check(job,data),first=original.events[0]
  const sameBefore=arm==='guard'?first.offset:arm==='pair'?first.offset+first.plan.actions.length:first.offset+1
  assert.deepEqual(data.trace.slice(0,sameBefore),original.trace.slice(0,sameBefore))
  if(arm==='one')assert.deepEqual(data,w.one.data)
  else{
    assert.equal(attempts[0].round,first.round)
    assert.ok(attempts[0].opening)
    assert.deepEqual(attempts[0].proposal,first.plan.actions)
    let last=0
    for(const a of attempts){
      assert.ok(a.round>last&&a.round<first.round+5)
      assert.equal(a.opening,!last)
      last=a.round
      const filtered=a.proposal.filter(t=>arm==='pair'||t.id===(arm==='guard'?a.guard:a.gun))
      if(arm!=='guard'||a.chosen.length)assert.deepEqual(a.chosen,filtered)
    }
    assert.deepEqual(data.events.filter(t=>t.action.kind==='move').map(e=>[e.round,e.action]),
      attempts.flatMap(p=>p.chosen.map(a=>[p.round,a])))
    assert.ok(data.events.every(t=>arm==='pair'?['rear','guard','fire','counterpress'].includes(t.stage):t.stage===arm))
  }
  let same=0
  while(same<original.trace.length&&isDeepStrictEqual(original.trace[same],data.trace[same]))same++
  return {id,arm,result,same,identical:original.hash===data.hash,orders:data.events.length,
    skipped:attempts.filter(t=>!t.chosen.length).length,stages:data.events.map(t=>t.stage)}
}

export function run({verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {model,winners,manifest,key}=inputs()
  const M=runtime()
  assert.notEqual(M.stats.name,'cachedStats')
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  const remove=installKnownForts(M)
  try{
    write(dir,'plan',manifest,locked)
    const rows=[]
    for(const w of winners)for(const arm of arms){
      const token=digest([key,w.id,arm])
      let value
      if(arm==='one')value={data:w.one.data,attempts:[],link:w.one.link}
      else{
        const file=join(dir,'games',w.id+'-'+arm+'.json.gz')
        if(!existsSync(file)){
          assert.ok(!locked)
          const t=play(M,w.job.proof,model,arm)
          validate(w,arm,t)
          compress(file,{...t,link:digest([token,t])})
        }
        value=packed(file)
        const {link,...trial}=value
        assert.equal(link,digest([token,trial]))
        if(repeat)assert.deepEqual(play(M,w.job.proof,model,arm),trial)
      }
      const row={...validate(w,arm,value),link:value.link}
      rows.push(row)
      console.log(JSON.stringify({id:w.id,arm,win:row.result.win,rounds:row.result.rounds,
        orders:row.orders,skipped:row.skipped,identical:row.identical}))
    }
    write(dir,'rows',rows,locked)
    const summary={plan:key,hash:digest(rows),won:Object.fromEntries(arms.map(a=>[a,rows.filter(
      t=>t.arm===a&&t.result.win).map(t=>t.id)]))}
    write(dir,'summary',summary,locked)
    return {dir,summary}
  }finally{remove();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}})
  console.log(JSON.stringify(run(v)))
}
