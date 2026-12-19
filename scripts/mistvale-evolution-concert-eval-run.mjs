// Native paired development trial. Keep the archived pivot "stay" data
// out of the controller. Regenerate every candidate from the opening.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,environment,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {setup as panel} from './mistvale-evolution-crossfire-eval-run.mjs'
import {inspect,interventions,compare,stats} from './mistvale-evolution-concert-eval-audit.mjs'
import {concert} from './mistvale-evolution-concert-play.mjs'
import {propose} from './mistvale-evolution-concert-plan.mjs'

export const home=join(root,'training/mistvale/evolution/concert-eval')
const arm='form',url=new URL(import.meta.url)
const reference='ad496c1ec89cbc4c404f3d3bde6f4fd40c314fa6d0ac5cf9aa8ffba15eb4d543'
const name=t=>t.i+'-'+t.seat+'.json.gz'
const get=(dir,k)=>read(join(dir,k+'.json'))
function dependencies(file,seen=new Set()){
  if(seen.has(file))return seen
  seen.add(file)
  const code=readFileSync(new URL(file,url),'utf8')
  for(const entry of code.matchAll(/(?:from\s*|import\s*)['"]\.\/(mistvale-[a-z0-9-]+\.mjs)['"]/g))
    dependencies(entry[1],seen)
  return seen
}
const files=Array.from(dependencies('mistvale-evolution-concert-play.mjs')).sort()
const revision=version([import.meta.url,...files,...['concert-eval-audit','crossfire-eval-run',
  'council-games','rendezvous-play','known-forts','rank-boards','beacon-orders','adaptive-driver',
  'campaign-stats','fork-source','fork-play','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='concert-eval/'+revision
export function setup(){
  const p=panel()
  assert.equal(p.key,reference)
  const {intent,shared}=p.weights,weights={intent,shared}
  const {prior,receipt,oldWeights,excluded,indices,mode,opponent,split,tasks}=p.plan
  const plan={revision,files,source:version(files),engine:environment(),reference,prior,receipt,oldWeights,
    excluded,indices,mode,opponent,split,tasks,arm,weights:digest(weights),
    protocol:'Fixed concert form on previously used dev maps. Native full games, every seat, no retries.'}
  const key=digest(plan),dir=join(home,key)
  return {dir,plan,key,weights,tasks,controls:p.source}
}
function simulate(M,proof,{intent,shared}){
  const log=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,shared)
    return checked(M,team,concert(M,team,intent,'form',e=>log.push(e)),r=>repairs.push(r))
  })
  return {data,log,repairs}
}
function control(M,proof,{intent,shared}){
  const salvo=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,shared)
    const normal=staged(masked(M),team,intent,'both')
    return checked(M,team,finish(M,team,normal,e=>salvo.push(e)),r=>repairs.push(r))
  })
  return {data,salvo,repairs}
}
// Reconstruct every proposal on the public pre-intervention view. Count
// only the actual recipients and attacks of the concert driver.
function review(M,proof,game,orders){
  if(!orders.length)return {form:inspect(proof,game.data),windows:[]}
  const P=masked(M),offsets=new Map(orders.map(e=>[e.offset,e])),windows=[]
  const log=new Map(game.log.map(t=>[t.round,t]))
  let count=0
  const form=inspect(proof,game.data,({offset,round,action,view})=>{
    const e=offsets.get(offset)
    if(!e)return
    count++
    let item=windows.at(-1)
    const entry=log.get(round)
    if(!item||item.round!==round){
      assert.deepEqual(propose(P,view,entry.replaced),entry.proposal)
      const best=entry.proposal.best
      assert.deepEqual(entry.first,best.move??{kind:'order',order:'charge',id:best.id})
      item={round,offset,regroup:!!best.move,cancelled:!!entry.cancelled,
        original:entry.replaced,recipients:[],shooters:[]}
      windows.push(item)
    }
    if(action.kind==='order'){
      assert.deepEqual(action,{kind:'order',order:'charge',id:entry.proposal.best.id})
      assert.equal(item.recipients.length,0)
      item.recipients=M.recipients(view,action.id,'charge').map(t=>t.id)
      assert.ok(item.recipients.length)
    }
    if(action.kind==='attack'){
      assert.ok(view.units.some(u=>!u.side&&u.id===action.id&&u.order==='charge'))
      item.shooters.push(action.id)
      assert.ok(item.shooters.length<=3)
    }
  })
  assert.equal(count,orders.length)
  assert.equal(windows.length,game.log.length)
  return {form,windows}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),sets=new Map()
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,repeat,old,prior,oldWeights,expected})=>{
    if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
    const proof=sets.get(t.index).load(t),{row}=proof
    assert.deepEqual([row.split,row.rival,row.terrain,row.config.victory],['dev','v1312',t.terrain,'leaders'])
    const weights=get(dir,'weights')
    assert.equal(digest(weights),expected)
    const request=digest([key,t,proof,expected,arm]),file=join(dir,'games',name(t))
    const play=()=>simulate(M,proof,weights)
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
    assert.equal(record.link,old.link)
    assert.equal(record.link,digest([record.request,record.game]))
    const base=record.game.data
    const orders=interventions(t,base,game)
    const change=compare(t,base,game.data,orders)
    const original=inspect(proof,base),{form,windows}=review(M,proof,game,orders)
    assert.deepEqual(original,old.score)
    const controlRepairs=record.game.log.repairs.length
    if(repeat&&(original.win!==form.win||controlRepairs||game.repairs.length)){
      assert.deepEqual(play(),game)
      const normal=control(M,proof,weights)
      assert.deepEqual(normal.data,base)
      assert.deepEqual(normal.repairs,record.game.log.repairs)
      assert.deepEqual(normal.salvo,record.game.log.salvo)
    }
    return {...t,fog:row.config.fog,original:record.link,link,results:{staged:original,form},
      change,orders,windows,controlRepairs,repairs:game.repairs.length}
  })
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
    const archived=plan.tasks.filter(t=>existsSync(join(dir,'games',name(t)))).length
    console.log(JSON.stringify({key,pid,running,archived,total:plan.tasks.length,sealed:existsSync(join(dir,'summary.json'))}))
  }
}
export async function run({threads=2,smoke=false,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  if(repeat)verify=true
  const {dir,key,plan,weights,tasks,controls}=setup()
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    write(dir,'weights',weights,verify)
    const jobs=tasks.map(t=>({key,dir,t,verify,repeat,old:controls.get(t.i+'/'+t.seat),
      prior:plan.prior,oldWeights:plan.oldWeights,expected:plan.weights}))
    const selected=smoke?[2,3,4].map(n=>jobs.find(t=>t.t.players===n)):jobs
    console.log(JSON.stringify({dir,key,pid:process.pid,threads,seats:selected.length}))
    const rows=await batch(url,tag,selected,null,threads)
    if(smoke)return console.log('Three initial seats passed. No scores reported.')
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
