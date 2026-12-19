// One immutable live arm on the previously used development panel.
// simulate() gets only the ordinary public controller inputs. The archived
// control is scanned for the decision point AFTER native gameplay.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,packed,compress,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup as panel} from './mistvale-evolution-crossfire-eval-run.mjs'
import {revision as source,locate} from './mistvale-evolution-crossfire-source.mjs'
import {simulate,validate} from './mistvale-evolution-crossfire-games.mjs'

const revision=version([import.meta.url,...['crossfire-source','crossfire-games','crossfire-policy',
  'crossfire-eval-run','campaign-stats','beacon-orders','rendezvous-play','fork-source','fork-play',
  'pressure-hold','maneuver-intent-fit','known-forts','rank-boards'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const home=join(root,'training/mistvale/evolution/crossfire-trial')
const reference='ad496c1ec89cbc4c404f3d3bde6f4fd40c314fa6d0ac5cf9aa8ffba15eb4d543'
const arm='hunt',url=new URL(import.meta.url),tag='crossfire-trial/'+revision
const name=t=>t.i+'-'+t.seat+'.json.gz'
const label=t=>t.i+'/'+t.seat
export function setup(){
  const old=panel()
  assert.equal(old.key,reference)
  const {tasks,weights:{intent,shared},source:controls}=old
  const {prior,receipt,oldWeights,excluded,indices,opponent,mode,split}=old.plan
  const weights={intent,shared}
  const plan={revision,source,engine:environment(),reference,prior,receipt,oldWeights,excluded,
    weights:digest(weights),indices,opponent,mode,split,arm,tasks,
    method:'Previously used development panel. Native full games, all seats, fixed hunt, no retries or selection.'}
  const key=digest(plan),dir=join(home,key)
  return {dir,plan,key,weights,controls,tasks}
}
export function check(t,old,point,game){
  const {data,log}=game,{seat}=t
  assert.equal(data.terrain,t.terrain)
  assert.equal(data.combat,old.combat)
  assert.equal(log.length,point?1:0)
  if(point){
    assert.equal(log[0].arm,arm)
    assert.deepEqual(log[0].proposal,point.proposal)
    const previous=old.trace[point.offset-1]
    assert.deepEqual(previous.slice(0,2),[seat,point.proposal.round])
    assert.equal(previous[2].kind,'attack')
    assert.equal(previous[2].id,point.proposal.unit.id)
    assert.equal(point.hash,digest(old.trace.slice(0,point.offset)))
  }
  const orders=data.events.filter(e=>e.stage==='response-hunt'||e.stage==='response-hit')
  if(!point?.proposal.hunt){
    assert.deepEqual(log[0]?.sent??[],[])
    assert.deepEqual(orders,[])
    assert.equal(old.hash,data.hash)
    assert.deepEqual(old.trace,data.trace)
    assert.deepEqual(old.result,data.result)
    return null
  }
  validate({...t,point},old,arm,game)
  assert.deepEqual(orders.map(e=>e.action),log[0].sent)
  orders.forEach((e,j)=>assert.equal(e.offset,point.offset+j))
  if(data.hash===old.hash){
    assert.deepEqual(old.trace,data.trace)
    assert.deepEqual(old.result,data.result)
    return null
  }
  const offset=data.trace.findIndex((a,i)=>JSON.stringify(a)!==JSON.stringify(old.trace[i]))
  assert.ok(offset>=point.offset&&old.trace[offset])
  const [k,round,action]=data.trace[offset]
  assert.equal(k,seat)
  assert.deepEqual(old.trace[offset].slice(0,2),[seat,round])
  assert.deepEqual(old.trace.slice(0,offset),data.trace.slice(0,offset))
  return {offset,round,original:old.trace[offset][2],action,prefix:digest(data.trace.slice(0,offset))}
}
function inspect(proof,data){
  const result=terminal(data,proof.row.seat)
  scan({proof,base:{...data,win:result.win}},undefined,[])
  return result
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),sets=new Map()
  installKnownForts(M)
  await batch(url,tag,null,({key,dir,t,verify,repeat,original,oldWeights,prior,expected})=>{
    if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
    const proof=sets.get(t.index).load(t),{row}=proof
    assert.deepEqual([row.split,row.config.victory,row.rival,row.terrain],['dev','leaders','v1312',t.terrain])
    const weights=read(join(dir,'weights.json'))
    assert.equal(digest(weights),expected)
    const request=digest([key,t,proof,expected,arm]),file=join(dir,'games',name(t))
    const play=()=>simulate(M,{proof,env:{config:{policy:weights.shared}}},weights.intent,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      compress(file,{request,game,link:digest([request,game])})
    }
    const {game,request:q,link}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const record=packed(join(home,'../pivot/arena',prior,'stay',name(t)))
    assert.equal(record.request,digest([prior,t,proof,'stay',oldWeights]))
    assert.equal(record.link,original.link)
    assert.equal(record.link,digest([record.request,record.game]))
    const old=record.game.data
    const point=locate(M,proof,old)
    const change=check(t,old,point,game)
    const staged=inspect(proof,old),hunt=inspect(proof,game.data)
    assert.deepEqual(staged,original.score)
    if(repeat&&(hunt.win!==staged.win||game.repairs.length))assert.deepEqual(play(),game)
    return {...t,fog:row.config.fog,original:record.link,link,results:{staged,hunt},
      point,change,sent:game.log[0]?.sent??[],blocked:!!game.log[0]?.blocked,
      repairs:game.repairs.length,controlRepairs:record.game.log.repairs.length}
  })
}
export function stats(rows){
  const ids=(a,b)=>rows.filter(t=>t.results.staged.win===a&&t.results.hunt.win===b).map(label)
  return {play:report(rows,['staged',arm]),gained:ids(false,true),lost:ids(true,false),
    opportunities:rows.filter(t=>t.point).length,active:rows.filter(t=>t.point?.proposal.hunt).length,
    attacks:rows.filter(t=>t.sent.some(a=>a.kind==='attack')).length,
    blocked:rows.filter(t=>t.blocked).length,repairs:rows.reduce((n,t)=>n+t.repairs,0),
    controlRepairs:rows.reduce((n,t)=>n+t.controlRepairs,0)}
}
export function status(){
  for(const key of readdirSync(home).filter(k=>/^[a-f0-9]{64}$/.test(k))){
    const dir=join(home,key),path=join(dir,'trainer.pid')
    const plan=read(join(dir,'plan.json'))
    assert.equal(key,digest(plan))
    const pid=existsSync(path)?Number(readFileSync(path,'utf8')):null
    let running=false
    if(pid)try{process.kill(pid,0);running=true}catch(e){if(e.code!=='ESRCH')throw e}
    const archived=plan.tasks.filter(t=>existsSync(join(dir,'games',name(t)))).length
    console.log(JSON.stringify({key,pid,running,archived,total:plan.tasks.length,sealed:existsSync(join(dir,'summary.json'))}))
  }
}
export async function run({threads=2,repeat=false,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  const {dir,plan,key,weights,tasks,controls}=setup()
  if(repeat)verify=true
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    write(dir,'weights',weights,verify)
    console.log(JSON.stringify({key,dir,threads,pid:process.pid,seats:tasks.length}))
    const jobs=tasks.map(t=>({key,dir,t,verify,repeat,prior:plan.prior,oldWeights:plan.oldWeights,
      original:controls.get(label(t)),expected:plan.weights}))
    const rows=await batch(url,tag,jobs,null,threads)
    const by=field=>Object.fromEntries(Array.from(Map.groupBy(rows,t=>t[field]),([key,list])=>[key,stats(list)]))
    const summary={key,hash:digest(rows),...stats(rows),byBatch:by('index'),byFog:by('fog')}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({hash:summary.hash,...summary.play.all,active:summary.active,
      blocked:summary.blocked,repairs:summary.repairs,gained:summary.gained,lost:summary.lost}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{status:{type:'boolean'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  if(values.status)status()
  else await run({...values,threads:Number(values.threads??2)})
}
