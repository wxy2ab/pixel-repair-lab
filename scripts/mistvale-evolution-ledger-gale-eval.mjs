// Re-use the ledger development controls. One training-defined rule,
// no branch chooser and no sampling based on results or opportunities.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {simulate,verifyGame} from './mistvale-evolution-ledger-burst.mjs'
import {simulate as original} from './mistvale-evolution-truce-games.mjs'
import {inspect} from './mistvale-evolution-concert-eval-audit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {readControl,home as previous,load,record,filename,label} from './mistvale-evolution-ledger-eval-control.mjs'

const url=new URL(import.meta.url),control='fb99ebefc81c972fa28a67040e3c21b5a2a38fa7824e11b470b2695093f7a325'
const revision=version([url.href,...['ledger-eval-control','ledger-burst','ledger-gale','relief-mask',
  'truce-games','truce-play','outrider-wing','detach-lanes','contact-field','rendezvous-play','beacon-orders',
  'council-games','known-forts','runtime','campaign-stats','concert-eval-audit','fork-play','fork-source'
].map(k=>'mistvale-evolution-'+k+'.mjs')])
const start=6,mode='focus',tag='ledger-gale-eval/'+revision
export const home=join(root,'training/mistvale/evolution/ledger-gale-eval')
const get=(folder,k)=>read(join(folder,k+'.json'))
export function setup(){
  const db=readControl()
  assert.equal(db.key,control)
  assert.deepEqual(db.plan.indices,[14725,14726])
  const tasks=db.tasks.filter(t=>t.players===4)
  assert.equal(tasks.length,48)
  for(const group of Map.groupBy(tasks,t=>t.i).values()){
    assert.deepEqual(group.map(t=>t.seat),[0,1,2,3])
    assert.ok(group.every(t=>t.town===group[0].town&&t.terrain===group[0].terrain))
  }
  const plan={revision,control,receipt:db.receipt,weights:db.plan.weights,start,mode,tasks,
    scope:'Previously used ledger dev maps, four players vs V13.12. Run all unlimited seats and retain all limited controls.'}
  const key=digest(plan)
  return {key,dir:join(home,key),db,plan,tasks}
}
function contrast(t,old,game){
  const {data,log}=game
  const score=verifyGame(t,old,start,game)
  const note=log[0]
  if(note)assert.deepEqual([note.mode,note.situation.round,note.situation.players],[mode,start,4])
  const steps=note?.steps??[]
  let change=null
  if(old.hash===data.hash){
    assert.deepEqual(old.trace,data.trace)
    assert.deepEqual(old.result,data.result)
  }else{
    const j=data.trace.findIndex((e,j)=>JSON.stringify(e)!==JSON.stringify(old.trace[j]))
    assert.ok(steps.length&&j>=0&&j<old.trace.length)
    assert.deepEqual(data.trace[j].slice(0,2),[t.seat,start])
    assert.deepEqual(old.trace[j].slice(0,2),[t.seat,start])
    assert.deepEqual(old.trace.slice(0,j),data.trace.slice(0,j))
    change={offset:j,prefix:digest(old.trace.slice(0,j)),original:old.trace[j][2],action:data.trace[j][2]}
  }
  return {score,situation:note?.situation??null,steps:steps.map(e=>e.reason),change}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),folder=join(previous,'control'),weights=get(folder,'weights')
  installKnownForts(M)
  const db={key:control,dir:folder,plan:get(folder,'plan')}
  assert.equal(digest(db.plan),control)
  assert.equal(digest(weights),db.plan.weights)
  let pin
  await batch(url,tag,null,({t,key,link,verify,repeat})=>{
    const dir=join(home,key)
    if(!pin){
      const p=get(dir,'plan')
      assert.deepEqual([p.revision,p.control,p.start,p.mode,p.weights],[revision,control,start,mode,db.plan.weights])
      pin=digest(p)
    }
    assert.equal(pin,key)
    const src=load(t,weights)
    const before=record(db,t,src.proof,link).game,old=before.data
    const base=inspect(src.proof,old)
    const row={...t,original:link,link,reused:!!t.town,baseRepairs:before.repairs.length}
    if(t.town)return {...row,situation:null,change:null,steps:[],repairs:before.repairs.length,results:{base,focus:base}}
    const file=join(dir,'games',filename(t))
    const request=digest([key,t,link,src.proof,db.plan.weights,start,mode])
    const trial=()=>simulate(M,src,weights.intent,start,()=>mode)
    if(!existsSync(file)){
      assert.ok(!verify,'Missing unrestricted seat')
      const game=trial()
      contrast(t,old,game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const stored=packed(file),{game}=stored
    assert.equal(stored.request,request)
    assert.equal(stored.link,digest([request,game]))
    const {score,...out}=contrast(t,old,game)
    assert.deepEqual(inspect(src.proof,game.data),score)
    if(out.change||game.repairs.length||before.repairs.length){
      const id=label(t).replace('/','-'),proof=join(dir,'repeat')
      if(repeat||!existsSync(join(proof,id+'.json'))){
        assert.ok(!verify||repeat)
        assert.deepEqual(original(M,src,weights.intent,'base'),before)
        assert.deepEqual(trial(),game)
      }
      write(proof,id,{key,request,base:link,focus:stored.link},verify)
    }
    return {...row,...out,request,link:stored.link,repairs:game.repairs.length,results:{base,focus:score}}
  })
}
export function describe(rows){
  const ids=(a,b)=>rows.filter(t=>t.results.base.win===a&&t.results.focus.win===b).map(label)
  const play=report(rows,['base','focus']).all
  const changed=rows.filter(t=>t.change).map(label)
  assert.equal(play.pairs.focusVsBase.changed,changed.length)
  return {play,played:rows.filter(t=>!t.reused).length,proposed:rows.filter(t=>t.situation).length,
    issued:rows.filter(t=>t.steps.length).length,baseRepairs:rows.reduce((s,t)=>s+t.baseRepairs,0),
    repairs:rows.reduce((s,t)=>s+t.repairs,0),changed,gained:ids(false,true),lost:ids(true,false)}
}
export async function run({threads=3,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=3)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  if(repeat)verify=true
  const {dir,key,db,plan,tasks}=setup()
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,threads,pid:process.pid,seats:tasks.length,open:tasks.filter(t=>!t.town).length}))
    const jobs=tasks.map(t=>({key,t,link:db.links.get(label(t)),verify,repeat}))
      .sort((a,b)=>Number(!!a.t.town)-Number(!!b.t.town))
    const rows=await batch(url,tag,jobs,null,threads)
    const order=new Map(tasks.map((t,j)=>[label(t),j]))
    rows.sort((a,b)=>order.get(label(a))-order.get(label(b)))
    assert.deepEqual(rows.map(label),tasks.map(label))
    const unlimited=rows.filter(t=>!t.town)
    const summary={key,hash:digest(rows),all:describe(rows),unlimited:unlimited.length?describe(unlimited):null,
      byMap:Object.fromEntries(Array.from(Map.groupBy(unlimited,t=>t.i),([k,g])=>[k,describe(g)]))}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({...summary,byMap:undefined}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??3)})
}
