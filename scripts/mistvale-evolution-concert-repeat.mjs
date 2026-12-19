import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-concert-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {reinforce} from './mistvale-evolution-concert-post.mjs'
import {book as alarms,describe} from './mistvale-evolution-concert-alarm.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['concert-post','concert-alarm','contact-field',
  'detach-lanes','detach-policy','relief-mask','pivot-source','council-games','known-forts','maneuver-stage',
  'beacon-orders','rendezvous-play','sentry-atlas','fork-play','maneuver-intent-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='reinforce/'+revision
export function validate(t,old,start,game){
  const {data,log}=game
  assert.equal(data.terrain,old.terrain)
  assert.equal(data.combat,old.combat)
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  const actions=data.events.filter(e=>e.stage==='reinforce')
  assert.deepEqual(log,actions.map(({offset,...e})=>e))
  for(const e of log)assert.ok(e.round>=start&&e.round<start+3)
  const first=actions[0]
  if(first){
    assert.deepEqual(old.trace[first.offset],[t.seat,first.round,{kind:'end'}])
    assert.deepEqual(data.trace.slice(0,first.offset),old.trace.slice(0,first.offset))
  }else assert.deepEqual(old.trace,data.trace)
  return terminal(data,t.seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,seat,players,index,terrain,round}=t
    const trials={},wins=[],results={base:t.source}
    for(const [mode,start] of [['guard',round],['escape',Math.max(1,round-1)]]){
      const file=join(dir,mode,i+'-'+seat+'.json.gz')
      const request=digest([key,t,src.proof,src.env.config.policy,mode,start])
      function play(){
        const log=[],repairs=[]
        const data=match(M,src.proof,ctx=>{
          const team=parent(ctx,src.env.config.policy)
          return checked(M,team,reinforce(M,team,intent,start,mode,e=>log.push(e)),r=>repairs.push(r))
        })
        return {log,repairs,data}
      }
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=play()
        validate(t,old,start,game)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {request:q,link,game}=packed(file)
      assert.equal(q,request)
      assert.equal(link,digest([request,game]))
      const result=validate(t,old,start,game)
      if(verify&&(result.win||game.repairs.length))assert.deepEqual(play(),game)
      results[mode]=result
      const last=game.data.trace.findLast(([k])=>k===seat)[1]
      trials[mode]={link,start,last,repairs:game.repairs.length,log:game.log}
      if(result.win){
        wins.push(evidence(t,src.proof,'concert-'+mode,file,link,game.data,result))
        break
      }
    }
    return {i,seat,players,index,terrain,round,trials,wins,results}
  })
}
let archive
export function setup(n){
  const db=archive??=alarms(),src=design(n)
  const tasks=src.tasks.flatMap(t=>{
    const r=db.rows.find(x=>x.i===t.i&&x.seat===t.seat)
    assert.deepEqual([r.terrain,r.baseline],[t.terrain,t.source])
    const w=r.windows.at(-1)
    return r.solved||!describe(w).burst?[]:[{...t,round:w.round}]
  })
  const plan={revision,n,engine:environment(),alarm:db.key,hash:db.summary.hash,
    tasks,source:src.key,intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'reinforce',key)
  return {key,dir,plan}
}
export function book(n){
  const o=setup(n),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(o.plan,get(o.dir,'plan'))
  assert.equal(summary.key,o.key)
  assert.equal(summary.hash,digest(rows))
  return {...o,rows,summary}
}
export async function run(n,verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n,tasks:plan.tasks.length}))
    const jobs=plan.tasks.map(t=>({t,key,dir,verify}))
    const rows=jobs.length?await batch(url,tag,jobs,null,threads):[]
    const trials=rows.flatMap(t=>Object.values(t.trials))
    const summary={key,hash:digest(rows),n,seats:rows.length,played:trials.length,
      changed:trials.filter(t=>t.log.length).length,
      gained:rows.filter(t=>t.wins.length).map(t=>[t.i,t.seat,t.wins[0].arm]),
      later:rows.filter(t=>Object.values(t.trials).some(x=>x.last>t.round)).length,
      repairs:trials.reduce((s,t)=>s+t.repairs,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.REINFORCE_WORKERS||3))
