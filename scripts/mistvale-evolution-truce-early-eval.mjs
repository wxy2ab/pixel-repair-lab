// Two fresh development batches. Every eligible physical seat is played
// twice from the opening. No replay, outcome or seat id enters early().
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {readControl,filename,label} from './mistvale-evolution-truce-eval-control.mjs'
import {simulate} from './mistvale-evolution-truce-games.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {early,alert} from './mistvale-evolution-truce-early.mjs'
import {forecast} from './mistvale-evolution-truce-radar.mjs'
import {sense} from './mistvale-evolution-truce-frames.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
export const home=join(root,'training/mistvale/evolution/truce-early-eval')
export const indices=[14723,14724]
const url=new URL(import.meta.url)
const revision=version([url.href,...['truce-early','truce-eval-control','truce-games','truce-play','truce-radar',
  'truce-frames','truce-survey','concert-post','concert-shelter','adapt-situation','adapt-play',
  'known-forts','rank-boards','runtime','beacon-orders','council-games','rendezvous-play','fork-play',
  'fork-source','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='early-eval/'+revision
const get=k=>read(join(home,k+'.json'))
export function setup(){
  const db=readControl(),source=survey()
  assert.equal(db.key,'7661abcd009fb3343805e5cca5e71c2247ea667b82b79cea7a7cf2d2cb39bd02')
  assert.deepEqual([source.plan.first,source.plan.end],[33,42])
  const weights={...db.weights,model:source.models[42]}
  assert.ok(weights.model)
  const used=new Set([...db.excluded,...db.plan.maps.map(t=>t.terrain)])
  assert.equal(used.size,12372)
  const excluded=[...used].sort(),seeds=new Set(),maps=[],tasks=[]
  for(const index of indices){
    assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)))
    const b=boards(index)
    for(const t of b.tasks){
      const {config,split,rival,terrain}=b.load(t).row
      assert.deepEqual([split,rival],['dev','v1312'])
      if(!t.seat){
        assert.ok(!used.has(terrain)&&!seeds.has(config.seed))
        assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000)
        used.add(terrain)
        seeds.add(config.seed)
        maps.push({index,i:t.i,terrain,config})
      }
      if(config.victory==='leaders'&&!(config.townLimits?.actions??0))
        tasks.push({...t,index,terrain,fog:config.fog,mode:config.mode})
    }
    for(const n of [2,3,4]){
      const rows=tasks.filter(t=>t.index===index&&t.players===n)
      assert.equal(rows.length,n*2)
      for(const g of Map.groupBy(rows,t=>t.i).values())assert.deepEqual(g.map(t=>t.seat),Array.from({length:n},(_,j)=>j))
    }
  }
  assert.equal(tasks.length,36)
  const plan={revision,engine:environment(),previous:db.key,source:source.key,models:source.summary.models,
    through:42,model:digest(weights.model),weights:digest(weights),excluded:digest(excluded),blocked:excluded.length,
    indices,maps,tasks,split:'dev',opponent:'v1312',protocol:'Native truce base vs early from initial positions. All unrestricted-town leader seats, no retries.'}
  return {plan,key:digest(plan),weights,excluded}
}
function play(M,src,weights){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,weights.shared)
    return checked(M,team,early(M,team,weights.intent,weights.model,e=>log.push(e)),r=>repairs.push(r))
  })
  return {data,log,repairs}
}
function archived(t,key,src,arm,hash,start,verify){
  const file=join(home,arm,filename(t)),request=digest([key,t,src.proof,hash,arm])
  if(!existsSync(file)){
    assert.ok(!verify)
    const game=start()
    compress(file,{request,game,link:digest([request,game])})
  }
  const r=packed(file)
  assert.equal(r.request,request)
  assert.equal(r.link,digest([request,r.game]))
  return r
}
export function validate(P,proof,t,model,original,game){
  const old=original.data,{data,log}=game
  assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
  const base=terminal(old,t.seat),early=terminal(data,t.seat)
  const extra=data.events.filter(e=>e.stage==='early')
  assert.deepEqual(extra.map(({offset,...e})=>e),log.flatMap(t=>t.sent))
  for(const d of [old,data])for(const e of d.events)assert.deepEqual(d.trace[e.offset],[t.seat,e.round,e.action])
  let last,first
  scan({proof,base:{...old,win:base.win}},({offset,view})=>{
    if(first)return
    const now=sense(P,view,last)
    if(!now)return
    last=now.state
    assert.equal(now.p.town,0)
    const scores=forecast(model,now.p)
    if(alert(now.p,scores))first={offset,p:now.p,scores}
  },['turn'])
  scan({proof,base:{...data,win:early.win}})
  assert.equal(!!first,!!log.length)
  if(first)assert.equal(digest([log[0].p,log[0].scores]),digest([first.p,first.scores]))
  for(const entry of log){
    assert.equal(digest(entry.scores),digest(forecast(model,entry.p)))
    assert.ok(alert(entry.p,entry.scores))
  }
  assert.ok(log.filter(note=>note.sent.length).length<=1)
  if(extra.length){
    const {offset,round}=extra[0]
    assert.ok(offset>=first.offset)
    assert.deepEqual(old.trace.slice(0,offset),data.trace.slice(0,offset))
    assert.deepEqual(old.trace[offset].slice(0,2),[t.seat,round])
    assert.ok(extra.every(e=>e.round===round))
  }else{
    assert.deepEqual(old.trace,data.trace)
    assert.deepEqual(old.result,data.result)
  }
  return {first:first?.offset??null,extra,results:{base,early}}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),P=masked(M),sets=new Map()
  installKnownForts(M)
  const plan=get('plan'),weights=get('weights')
  assert.equal(digest(weights),plan.weights)
  await batch(url,tag,null,({t,key,verify,repeat})=>{
    assert.equal(digest(plan),key)
    if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
    const proof=sets.get(t.index).load(t),{row}=proof
    assert.deepEqual([row.split,row.rival,row.terrain,row.config.victory,row.config.townLimits?.actions??0],
      ['dev','v1312',t.terrain,'leaders',0])
    const src={proof,env:{config:{policy:weights.shared}}}
    const base=()=>simulate(M,src,weights.intent,'base'),trial=()=>play(M,src,weights)
    const a=archived(t,key,src,'base',plan.weights,base,verify)
    const b=archived(t,key,src,'early',plan.weights,trial,verify)
    const data=validate(P,proof,t,weights.model,a.game,b.game)
    const links={base:a.link,early:b.link},repairs=a.game.repairs.length+b.game.repairs.length
    if(repairs||data.results.base.win!==data.results.early.win){
      const name=label(t).replace('/','-')
      if(repeat||!existsSync(join(home,'repeat',name+'.json'))){
        assert.ok(!verify||repeat)
        assert.deepEqual(base(),a.game)
        assert.deepEqual(trial(),b.game)
      }
      write(join(home,'repeat'),name,{key,t,links},verify)
    }
    return {...t,...data,links,repairs,log:b.game.log}
  })
}
function summarize(rows){
  const ids=(a,b)=>rows.filter(t=>t.results.base.win===a&&t.results.early.win===b).map(label)
  const orders=rows.flatMap(t=>t.extra)
  return {seats:rows.length,alerted:rows.filter(t=>t.log.length).length,active:rows.filter(t=>t.extra.length).length,
    gained:ids(false,true),lost:ids(true,false),repairs:rows.reduce((s,t)=>s+t.repairs,0),
    actions:Object.fromEntries(Array.from(Map.groupBy(orders,t=>t.reason),([k,g])=>[k,g.length])),
    play:report(rows,['base','early'])}
}
export async function run({threads=3,verify=false,prepare=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=3)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  if(repeat)verify=true
  const release=verify?()=>{}:lock(home)
  try{
    const {key,plan,weights,excluded}=setup()
    write(home,'excluded',excluded,verify)
    write(home,'weights',weights,verify)
    write(home,'plan',plan,verify)
    console.log(JSON.stringify({key,source:plan.source,pid:process.pid,threads,n:plan.tasks.length}))
    if(prepare)return
    const jobs=plan.tasks.map(t=>({t,key,verify,repeat})).sort((a,b)=>b.t.players-a.t.players)
    const rows=await batch(url,tag,jobs,null,threads)
    const order=new Map(plan.tasks.map((t,j)=>[label(t),j]))
    rows.sort((a,b)=>order.get(label(a))-order.get(label(b)))
    assert.deepEqual(rows.map(label),plan.tasks.map(label))
    const byBatch=Object.fromEntries(Array.from(Map.groupBy(rows,t=>t.index),([k,g])=>[k,summarize(g)]))
    const summary={key,hash:digest(rows),...summarize(rows),byBatch}
    write(home,'rows',rows,verify)
    write(home,'summary',summary,verify)
    console.log(JSON.stringify({...summary,byBatch:undefined,play:summary.play.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??3)})
}
