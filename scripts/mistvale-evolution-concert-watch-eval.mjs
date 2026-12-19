// One frozen table from training 33..42. Every leader seat on the
// previously used 51/52 development panel, no promotion or retry.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root,version,packed,compress,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup as panel} from './mistvale-evolution-concert-eval-run.mjs'
import {inspect} from './mistvale-evolution-concert-eval-audit.mjs'
import {book as alarms} from './mistvale-evolution-concert-alarm.mjs'
import {fit,watch} from './mistvale-evolution-concert-watch.mjs'
import {validate} from './mistvale-evolution-concert-repeat.mjs'
export const home=join(root,'training/mistvale/evolution/concert-watch-eval')
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['concert-watch','concert-repeat','concert-post','concert-alarm',
  'concert-eval-run','concert-eval-audit','contact-field','detach-lanes','detach-policy','relief-mask','pivot-source',
  'council-games','known-forts','maneuver-stage','beacon-orders','rendezvous-play','fork-play','fork-source','runtime',
  'rank-boards','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='concert-watch-eval/'+revision
const seat=t=>t.i+'/'+t.seat
const file=t=>t.i+'-'+t.seat+'.json.gz'
export function setup(){
  const history=alarms()
  assert.equal(history.rows.length,540)
  const training=new Set(history.rows.map(t=>t.terrain))
  assert.equal(training.size,180)
  const {start}=fit(history.rows)
  const p=panel()
  assert.equal(p.key,'a0d6d16cf25466d491b9f2a88be0b196ad536785faf5155f97b71fbbcdb92e88')
  const {tasks,prior,oldWeights}=p.plan
  assert.equal(tasks.length,108)
  assert.ok(tasks.every(t=>!training.has(t.terrain)&&t.victory==='leaders'&&[51,52].includes(t.index)))
  const weights={...p.weights,start}
  const plan={revision,engine:environment(),alarm:history.key,training:history.summary.hash,trainMaps:training.size,
    parent:p.key,prior,oldWeights,tasks,start,weights:digest(weights),split:'dev',opponent:'v1312',
    protocol:'Reused development maps. Native watch from opening if town actions has a start, else identical stay.'}
  const key=digest(plan),dir=join(home,key)
  return {key,dir,plan,weights,controls:p.controls}
}
function play(M,proof,{intent,shared,start},town){
  const log=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,shared)
    const player=watch(M,team,intent,{start},e=>log.push(e))
    return checked(M,team,v=>{
      assert.equal(M.townLimits(v).actions,town)
      return player(v)
    },r=>repairs.push(r))
  })
  return {data,log,repairs}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),sets=new Map()
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,prior,oldWeights,expected,control,verify,repeat})=>{
    if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
    const proof=sets.get(t.index).load(t),{row}=proof
    assert.deepEqual([row.split,row.rival,row.terrain,row.config.victory,row.seat],['dev','v1312',t.terrain,'leaders',t.seat])
    const weights=read(join(dir,'weights.json'))
    assert.equal(digest(weights),expected)
    const town=row.config.townLimits?.actions??0,g=open(row.config)
    try{assert.equal(M.townLimits(g.view()).actions,town)}finally{g.dispose()}
    const start=weights.start[town]
    const saved=packed(join(home,'../pivot/arena',prior,'stay',file(t)))
    assert.equal(saved.request,digest([prior,t,proof,'stay',oldWeights]))
    assert.equal(saved.link,control.link)
    assert.equal(saved.link,digest([saved.request,saved.game]))
    const old=saved.game.data,base=inspect(proof,old)
    assert.deepEqual(base,control.score)
    // townLimits comes from constant map rules. With start=Infinity the
    // wrapper returns the same staged + finish driver on every turn.
    const entry={...t,town,start:start??null,old:saved.link,controlRepairs:saved.game.log.repairs.length}
    if(start===undefined)return {...entry,reused:true,link:saved.link,log:[],repairs:0,results:{base,watch:base}}
    assert.ok(Number.isSafeInteger(start)&&start>0)
    const path=join(dir,'games',file(t)),request=digest([key,t,proof,expected,saved.link,town,start])
    if(!existsSync(path)){
      assert.ok(!verify)
      const game=play(M,proof,weights,town)
      validate(t,old,start,game)
      compress(path,{request,game,link:digest([request,game])})
    }
    const {request:q,link,game}=packed(path)
    assert.equal(request,q)
    assert.equal(link,digest([request,game]))
    const result=validate(t,old,start,game)
    assert.deepEqual(inspect(proof,game.data),result)
    assert.equal(!!game.log.length,result.hash!==base.hash)
    if(repeat&&(base.win!==result.win||game.repairs.length))assert.deepEqual(play(M,proof,weights,town),game)
    return {...entry,reused:false,link,log:game.log,repairs:game.repairs.length,results:{base,watch:result}}
  })
}
export function summarize(rows){
  const played=rows.filter(t=>!t.reused)
  const ids=(a,b)=>rows.filter(t=>t.results.base.win===a&&t.results.watch.win===b).map(seat)
  const actions=rows.flatMap(t=>t.log)
  return {seats:rows.length,played:played.length,reused:rows.length-played.length,changed:played.filter(t=>t.log.length).length,
    gained:ids(false,true),lost:ids(true,false),commands:actions.length,
    actions:Object.fromEntries(Array.from(Map.groupBy(actions,e=>e.reason),([k,v])=>[k,v.length])),
    repairs:rows.reduce((s,r)=>s+r.repairs,0),controlRepairs:rows.reduce((s,r)=>s+r.controlRepairs,0),
    play:report(rows,['base','watch'])}
}
export async function run({threads=3,verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=3)
  if(repeat)verify=true
  const {key,dir,plan,weights,controls}=setup()
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    write(dir,'weights',weights,verify)
    console.log(JSON.stringify({key,pid:process.pid,threads,start:plan.start}))
    const jobs=plan.tasks.map(t=>({key,dir,t,prior:plan.prior,oldWeights:plan.oldWeights,expected:plan.weights,
      control:controls.get(seat(t)),verify,repeat})).sort((a,b)=>b.t.players-a.t.players)
    const results=await batch(url,tag,jobs,null,threads)
    const order=new Map(plan.tasks.map((t,j)=>[seat(t),j]))
    const rows=results.sort((a,b)=>order.get(seat(a))-order.get(seat(b)))
    assert.deepEqual(rows.map(seat),plan.tasks.map(seat))
    const by=k=>Object.fromEntries(Array.from(Map.groupBy(rows,r=>r[k]),([v,g])=>[v,summarize(g)]))
    const summary={key,hash:digest(rows),...summarize(rows),byBatch:by('index'),byTown:by('town')}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({...summary,play:summary.play.all,byBatch:undefined,byTown:undefined}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??3)})
}
