// The candidate is sealed before opening a control receipt. A single
// public decision. Never run both alternatives and pick the better one.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {inspect} from './mistvale-evolution-concert-eval-audit.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {book as cycle} from './mistvale-evolution-truce-cycle.mjs'
import {select} from './mistvale-evolution-truce-learn.mjs'
import {book as training,locate,validate,simulate} from './mistvale-evolution-truce-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,setup as panel,readControl,load,record,filename,label} from './mistvale-evolution-truce-eval-control.mjs'

const control='7661abcd009fb3343805e5cca5e71c2247ea667b82b79cea7a7cf2d2cb39bd02'
const url=new URL(import.meta.url)
const revision=version([url.href,...['truce-eval-control','truce-games','truce-play','truce-cycle','truce-learn',
  'concert-eval-audit','known-forts','relief-mask','council-games','rendezvous-play','beacon-orders',
  'fork-source','fork-play','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='truce-trial/'+revision
const dir=join(home,'trial')
const get=(dir,name)=>read(join(dir,name+'.json'))
export function setup(){
  const {key:source,player,summary}=cycle(35)
  assert.equal(summary.player,digest(player))
  assert.deepEqual(Object.keys(player).sort(),['shield','wait'])
  for(const head of Object.values(player)){
    assert.deepEqual(Object.keys(head),['w'])
    assert.ok(head.w.length===29&&head.w.every(Number.isFinite))
  }
  const db=panel()
  assert.equal(db.key,control)
  assert.deepEqual(get(db.dir,'plan'),db.plan)
  assert.deepEqual(get(db.dir,'weights'),db.weights)
  const excluded=new Set(db.excluded)
  const fits=[33,34,35].map(k=>{
    const b=training(k)
    assert.ok(b.rows.every(t=>t.index===k&&excluded.has(t.terrain)))
    return {index:k,key:b.key,hash:b.summary.hash}
  })
  const plan={revision,control,source,fits,player:digest(player),weights:db.plan.weights,indices:db.plan.indices,
    policy:'select(player,first public proposal) from cycle 35; one controller change, no retry',
    reuse:'No proposal or a base decision is identical by construction; replay the control and validate the decision before reuse.',
    scope:'Fresh rank development 14721/14722. All 84 leader seats at 3 or 4 players. Same V13.12 rivals.'}
  return {plan,player,dir,key:digest(plan),db}
}
function play(M,src,weights,player){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,weights.shared)
    return checked(M,team,truce(M,team,weights.intent,p=>select(player,p),e=>log.push(e)),r=>repairs.push(r))
  })
  return {data,log,repairs}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),P=masked(M)
  installKnownForts(M)
  const plan=get(dir,'plan'),player=get(dir,'player'),baseDir=join(home,'control')
  const weights=get(baseDir,'weights'),parentPlan=get(baseDir,'plan')
  assert.equal(digest(player),plan.player)
  assert.equal(digest(parentPlan),plan.control)
  assert.equal(digest(weights),plan.weights)
  await batch(url,tag,null,({t,key,link:oldLink,verify,repeat})=>{
    assert.equal(key,digest(plan))
    const src=load(t,weights)
    const old=record({dir:baseDir,key:control,plan:parentPlan},t,src.proof,oldLink)
    const raw=old.game.data
    const point=locate(P,t,src,raw)
    assert.deepEqual(point,old.point)
    assert.deepEqual(old.game.log,point?[{forecast:point.proposal,mode:'base',turns:[]}]:[])
    const mode=point?select(player,point.proposal):'base'
    assert.ok(['base','shield','wait'].includes(mode))
    const base=inspect(src.proof,raw)
    const request=digest([key,t,src.proof,oldLink,point,mode])
    const common={...t,oldLink,request,point,mode,controlRepairs:old.game.repairs.length}
    if(mode==='base')return {...common,reused:true,link:oldLink,extra:0,repairs:old.game.repairs.length,results:{base,learned:base}}
    const file=join(dir,'games',filename(t))
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play(M,src,weights,player)
      assert.equal(game.log[0].mode,mode)
      validate(t,raw,point,game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,game,link}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    assert.equal(game.log[0].mode,mode)
    const learned=validate(t,raw,point,game)
    assert.deepEqual(learned,inspect(src.proof,game.data))
    const changed=base.win!==learned.win||game.repairs.length||old.game.repairs.length
    if(changed){
      const receipt=join(dir,'repeat',label(t).replace('/','-')+'.json')
      if(repeat||!existsSync(receipt)){
        assert.ok(!verify||repeat)
        assert.deepEqual(play(M,src,weights,player),game)
        assert.deepEqual(simulate(M,src,weights.intent,'base'),old.game)
      }
      write(join(dir,'repeat'),label(t).replace('/','-'),{request,oldLink,link},verify)
    }
    const extra=game.data.events.filter(e=>e.stage==='truce').length
    return {...common,reused:false,link,extra,repairs:game.repairs.length,results:{base,learned}}
  })
}
function summarize(rows){
  const ids=(a,b)=>rows.filter(t=>t.results.base.win===a&&t.results.learned.win===b).map(label)
  const sum=f=>rows.reduce((s,t)=>s+Number(f(t)),0)
  return {n:rows.length,eligible:sum(t=>!!t.point),replayed:sum(t=>!t.reused),reused:sum(t=>t.reused),extra:sum(t=>t.extra),
    choices:Object.fromEntries(['base','shield','wait'].map(m=>[m,sum(t=>t.mode===m)])),
    gained:ids(false,true),lost:ids(true,false),controlRepairs:sum(t=>t.controlRepairs),repairs:sum(t=>t.repairs),
    play:report(rows,['base','learned'])}
}
async function awaitControl(db,follow){
  while(!existsSync(join(db.dir,'receipt.json'))){
    assert.ok(follow,'Control receipt is incomplete')
    const pid=Number(readFileSync(join(db.dir,'trainer.pid'),'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    await delay(20000)
  }
}
export async function run({threads=2,verify=false,repeat=false,follow=false,prepare=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  if(repeat)verify=true
  const release=verify?()=>{}:lock(dir)
  try{
    const {db,key,plan,player}=setup()
    write(dir,'plan',plan,verify)
    write(dir,'player',player,verify)
    console.log(JSON.stringify({key,pid:process.pid,threads,source:plan.source,control}))
    if(prepare)return
    await awaitControl(db,follow)
    const {receipt,links,tasks}=readControl()
    write(dir,'control',receipt,verify)
    const jobs=tasks.map(t=>({key,t,link:links.get(label(t)),verify,repeat})).sort((a,b)=>b.t.players-a.t.players)
    const rows=await batch(url,tag,jobs,null,threads)
    const order=new Map(tasks.map((t,j)=>[label(t),j]))
    rows.sort((a,b)=>order.get(label(a))-order.get(label(b)))
    assert.deepEqual(rows.map(label),tasks.map(label))
    const byBatch=Object.fromEntries(Array.from(Map.groupBy(rows,t=>t.index),([k,g])=>[k,summarize(g)]))
    const summary={key,receipt,hash:digest(rows),...summarize(rows),byBatch}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({...summary,byBatch:undefined,play:summary.play.all}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'},follow:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??2)})
}
