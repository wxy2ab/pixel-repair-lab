// Predeclared fixed team policy. No trained selector, no retry, no
// conditions on previous results. Old points are used only after play.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup as panel} from './mistvale-evolution-crossfire-trial-run.mjs'
import {locate as findPoint} from './mistvale-evolution-crossfire-source.mjs'
import {locate,revision as source} from './mistvale-evolution-sequence-source.mjs'
import {command,equivalent} from './mistvale-evolution-sequence-driver.mjs'

export const home=join(root,'training/mistvale/evolution/sequence-eval')
const revision=version([import.meta.url,...['sequence-plan','sequence-driver','sequence-source',
  'crossfire-trial-run','crossfire-policy','crossfire-source','crossfire-eval-run','fork-play',
  'fork-source','known-forts','adaptive-driver','rendezvous-play','council-games','runtime',
  'campaign-stats','beacon-orders','rank-boards'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const prior='c1f77f12261388807ed8174f2a4df8fb8a9d46c1744f8d496648dc8c3adc160b'
const oldRows='165077b1040e9c60aef199655b2308775720819ad9039407f95f78eb761f32d8'
const tag='sequence-eval/'+revision,url=new URL(import.meta.url)
const name=t=>t.i+'-'+t.seat+'.json.gz'
const id=t=>t.i+'/'+t.seat
const get=(dir,key)=>read(join(dir,key+'.json'))
export function setup(){
  const p=panel()
  assert.equal(p.key,prior)
  write(p.dir,'plan',p.plan,true)
  write(p.dir,'weights',p.weights,true)
  const rows=get(p.dir,'rows'),summary=get(p.dir,'summary')
  assert.equal(summary.key,prior)
  assert.equal(summary.hash,oldRows)
  assert.equal(digest(rows),oldRows)
  assert.equal(rows.length,p.tasks.length)
  const points=p.tasks.map((t,j)=>{
    for(const k of Object.keys(t))assert.deepEqual(t[k],rows[j][k])
    const old=p.controls.get(id(t))
    assert.equal(rows[j].original,old.link)
    assert.deepEqual(rows[j].results.staged,old.score)
    return rows[j].point
  })
  const {indices,mode,opponent,split,tasks,excluded,weights,oldWeights,receipt}=p.plan
  const plan={revision,source,engine:environment(),prior,oldRows,points:digest(points),
    baseline:p.plan.prior,receipt,oldWeights,indices,mode,opponent,split,excluded,weights,
    tasks,choice:'team',protocol:'Previously used dev maps, native staged vs fixed team. All seats, no retries.'}
  const key=digest(plan),dir=join(home,key)
  return {key,plan,dir,tasks,weights:p.weights,controls:p.controls,points}
}
function simulate(M,proof,{shared,intent}){
  const log=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,shared)
    const start=command(M,team,intent,()=>'team',e=>log.push(e))
    return checked(M,team,start,e=>repairs.push(e))
  })
  return {log,repairs,data}
}
// First agreement may include orders the sequence driver explicitly
// kept and non-combat decisions it deferred to. Only sent orders differ.
export function check(t,old,point,proposed,game){
  const {data,log}=game,{seat}=t
  assert.equal(data.combat,old.combat)
  assert.equal(old.terrain,t.terrain)
  assert.equal(data.terrain,t.terrain)
  assert.equal(log.length,point?1:0)
  const info=log[0],events=data.events.filter(e=>e.stage==='sequence')
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  if(info){
    assert.equal(info.choice,'team')
    assert.deepEqual(info.point,point.proposal)
    assert.deepEqual(info.proposed,proposed)
    assert.equal(point.hash,digest(old.trace.slice(0,point.offset)))
    assert.ok(point.offset>0)
    const [k,r,a]=old.trace[point.offset-1]
    assert.deepEqual([k,r,a.kind,a.id],[seat,point.proposal.round,'attack',point.proposal.unit.id])
    assert.ok(Number.isInteger(info.kept)&&info.kept>=0&&Number.isInteger(info.delayed)&&info.delayed>=0)
    assert.ok(info.steps.length<=3)
    if(!proposed)assert.equal(info.steps.length+info.kept+info.delayed,0)
    assert.equal(info.changed,info.sent.length>0)
    assert.deepEqual(info.sent,events.map(e=>e.action))
    const actions=info.steps.flatMap(step=>[step.line[0].move,step.line[0].attack].filter(Boolean))
    if(info.cancelled)assert.equal(actions.pop()?.kind,'attack')
    assert.equal(actions.length,info.kept+info.sent.length)
    actions.slice(info.kept).forEach((a,j)=>assert.deepEqual(a,info.sent[j]))
    const unchanged=old.trace.slice(point.offset,point.offset+info.kept+info.delayed)
    const kept=unchanged.filter(([,,a])=>a.kind==='move'||a.kind==='attack')
    assert.equal(kept.length,info.kept)
    kept.forEach(([k,r,a],j)=>{
      assert.deepEqual([k,r],[seat,point.proposal.round])
      assert.ok(equivalent(a,actions[j]))
    })
  }
  if(!info?.changed){
    assert.equal(events.length,0)
    assert.equal(data.hash,old.hash)
    assert.deepEqual(old.trace,data.trace)
    assert.deepEqual(old.result,data.result)
    return null
  }
  const offset=point.offset+info.kept+info.delayed,round=point.proposal.round
  assert.deepEqual(old.trace[offset],[seat,round,info.replaced])
  assert.ok(!equivalent(info.replaced,info.sent[0]))
  assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
  assert.notEqual(data.hash,old.hash)
  for(const [j,e] of events.entries()){
    assert.equal(e.offset,offset+j)
    assert.equal(e.round,round)
  }
  return {offset,round,prefix:digest(data.trace.slice(0,offset)),original:info.replaced,action:info.sent[0]}
}
function inspect(proof,data){
  const score=terminal(data,proof.row.seat)
  scan({proof,base:{...data,win:score.win}},undefined,[])
  return score
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),sets=new Map()
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,repeat,expected,oldWeights,baseline,old,point})=>{
    if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
    const proof=sets.get(t.index).load(t),{row}=proof
    assert.deepEqual([row.terrain,row.split,row.config.victory,row.rival],[t.terrain,'dev','leaders','v1312'])
    const weights=get(dir,'weights')
    assert.equal(digest(weights),expected)
    const request=digest([key,t,proof,expected,'team']),file=join(dir,'games',name(t))
    const play=()=>simulate(M,proof,weights)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      compress(file,{request,game,link:digest([request,game])})
    }
    const {game,request:q,link}=packed(file)
    assert.equal(request,q)
    assert.equal(link,digest([request,game]))
    const record=packed(join(home,'../pivot/arena',baseline,'stay',name(t)))
    assert.equal(record.request,digest([baseline,t,proof,'stay',oldWeights]))
    assert.equal(record.link,old.link)
    assert.equal(record.link,digest([record.request,record.game]))
    const control=record.game.data
    assert.deepEqual(findPoint(M,proof,control),point)
    const proposed=point?locate(M,row.config,control.trace,{...t,point}):null
    const change=check(t,control,point,proposed,game)
    const staged=inspect(proof,control),team=inspect(proof,game.data)
    assert.deepEqual(staged,old.score)
    if(repeat&&(team.win!==staged.win||game.repairs.length))assert.deepEqual(play(),game)
    const info=game.log[0]
    return {...t,fog:row.config.fog,original:record.link,link,results:{staged,team},change,
      point,proposed,steps:info?.steps.length??0,kept:info?.kept??0,delayed:info?.delayed??0,
      sent:info?.sent??[],cancelled:!!info?.cancelled,repairs:game.repairs.length,
      controlRepairs:record.game.log.repairs.length}
  })
}
export function stats(rows){
  const ids=(a,b)=>rows.filter(t=>t.results.staged.win===a&&t.results.team.win===b).map(id)
  const sum=fn=>rows.reduce((v,t)=>v+Number(fn(t)),0)
  return {play:report(rows,['staged','team']),gained:ids(false,true),lost:ids(true,false),
    points:sum(t=>!!t.point),planned:sum(t=>!!t.proposed),changed:sum(t=>!!t.change),
    delayed:sum(t=>t.delayed>0),kept:sum(t=>t.kept>0),cancelled:sum(t=>t.cancelled),
    unchangedPlan:sum(t=>!!t.proposed&&!t.change),keptOrders:sum(t=>t.kept),
    sent:sum(t=>t.sent.length),attacks:sum(t=>t.sent.filter(a=>a.kind==='attack').length),
    repairs:sum(t=>t.repairs),controlRepairs:sum(t=>t.controlRepairs)}
}
export function status(){
  if(!existsSync(home))return
  for(const key of readdirSync(home).filter(k=>/^[a-f0-9]{64}$/.test(k))){
    const dir=join(home,key),path=join(dir,'trainer.pid')
    if(!existsSync(join(dir,'plan.json')))continue
    const plan=get(dir,'plan')
    assert.equal(digest(plan),key)
    const pid=existsSync(path)?Number(readFileSync(path,'utf8')):null
    let running=false
    if(pid)try{process.kill(pid,0);running=true}catch(e){if(e.code!=='ESRCH')throw e}
    console.log(JSON.stringify({key,pid,running,total:plan.tasks.length,
      archived:plan.tasks.filter(t=>existsSync(join(dir,'games',name(t)))).length,
      sealed:existsSync(join(dir,'summary.json'))}))
  }
}
export async function run({threads=2,smoke=false,verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  if(repeat)verify=true
  const {key,plan,tasks,dir,weights,controls,points}=setup()
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    write(dir,'weights',weights,verify)
    const jobs=tasks.map((t,j)=>({t,key,dir,verify,repeat,expected:plan.weights,baseline:plan.baseline,
      oldWeights:plan.oldWeights,old:controls.get(id(t)),point:points[j]}))
    const selected=smoke?[2,3,4].map(n=>jobs.find(t=>t.t.players===n)):jobs
    console.log(JSON.stringify({key,dir,pid:process.pid,threads,seats:selected.length}))
    const rows=await batch(url,tag,selected,null,threads)
    if(smoke)return console.log('Smoke checks passed. No scores reported.')
    const by=k=>Object.fromEntries(Array.from(Map.groupBy(rows,t=>t[k]),([v,g])=>[v,stats(g)]))
    const summary={key,hash:digest(rows),...stats(rows),byBatch:by('index'),byFog:by('fog')}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({...summary,play:summary.play.all,byBatch:undefined,byFog:undefined}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{status:{type:'boolean'},smoke:{type:'boolean'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  if(values.status)status()
  else await run({...values,threads:Number(values.threads??2)})
}
