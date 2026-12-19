import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {muster} from './mistvale-evolution-relief-muster.mjs'
import {setup as prior} from './mistvale-evolution-relief-revisit.mjs'

const revision=version([import.meta.url,'mistvale-evolution-relief-muster.mjs'])
const id=t=>t.i+'/'+t.seat
export function schedule(jobs){
  const list=[]
  const [a,,b]=jobs
  // Reproduce every point of the original pilot grid.
  for(const t of [a,b])for(const time of [6,7,8])for(const gate of [13,16,19]){
    list.push({id:id(t),method:time+'-'+gate,mode:{time,gate}})
  }
  for(const t of jobs)for(const intent of [true,false])
    list.push({id:id(t),method:intent?'muster':'quiet',mode:{intent}})
  return list
}
export function setup(){
  const db=prior(),path=join(db.dir,'115')
  const base=read(join(path,'summary.json')),rows=read(join(path,'rows.json'))
  assert.equal(base.key,digest(db.plan))
  assert.equal(base.hash,digest(rows))
  assert.equal(base.attempts,digest(read(join(path,'attempts.json'))))
  assert.equal(base.report.total,115)
  const list=schedule(db.jobs)
  const plan={source:digest(base),revision,list,model:db.plan.model,pilot:db.plan.pilot,
    purpose:'stockpile and rally, paired intent alarm on/off. Grid trained on two pilot failures.'}
  const dir=join(db.dir,'fleet',digest(plan))
  return {plan,dir,model:db.model,rows,base}
}
export function simulate(M,src,model,mode){
  const {proof,env}=src,repairs=[],log=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    return checked(M,team,muster(M,team,model,mode,log),t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function measure(log){
  const pilot=log.filter(t=>t.pilot),arms=['muster','quiet']
  const groups=Map.groupBy(log.filter(t=>!t.pilot),t=>t.id)
  const pairs=[...groups.values()].filter(a=>a.length===2)
  const scores={n:pairs.length,changed:0,muster:0,quiet:0,gain:0,loss:0}
  for(const [a,b] of pairs){
    assert.deepEqual([a.method,b.method],arms)
    scores.changed+=Number(a.score.hash!==b.score.hash)
    scores.muster+=Number(a.score.win)
    scores.quiet+=Number(b.score.win)
    scores.gain+=Number(a.score.win&&!b.score.win)
    scores.loss+=Number(!a.score.win&&b.score.win)
  }
  const grid=pilot.filter(t=>!arms.includes(t.method))
  return {grid:grid.length,gridWins:grid.filter(t=>t.score.win).length,scores,
    pilots:new Set(pilot.filter(t=>t.score.win).map(t=>t.id)).size,
    added:log.filter(t=>t.change==='gain').map(t=>t.id),
    faster:log.filter(t=>t.change==='refine').length}
}
export function run({limit=Infinity,verify=false}={}){
  assert.ok(limit===Infinity||Number.isInteger(limit)&&limit>0)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,model,plan,rows,base}=setup(),key=digest(plan),byId=new Map(rows.map(t=>[id(t),t]))
  const get=input(),M=runtime(),release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  const log=[]
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,n:plan.list.length}))
    for(const task of plan.list.slice(0,limit)){
      const {id,mode,method}=task,t=byId.get(id),src=get(t),{proof,env}=src
      assert.deepEqual([proof.row.i,proof.row.seat,proof.row.terrain,proof.row.split,proof.row.rival,
        proof.row.config.victory],[t.i,t.seat,t.terrain,'search','v1312','leaders'])
      const request=digest([key,proof,env.config.policy,task]),name=t.i+'-'+t.seat
      const path=join(dir,method),file=join(path,name+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=simulate(M,src,model,mode)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {request:stored,game,link}=packed(file)
      assert.equal(request,stored)
      assert.equal(link,digest([request,game]))
      const {data,repairs}=game,score=terminal(data,t.seat)
      assert.equal(data.terrain,t.terrain)
      const wind=data.trace.filter(([k,,a])=>k===t.seat&&a.kind==='use'&&a.item==='tailwind')
      const attack=data.trace.filter(([k,,a])=>k===t.seat&&a.kind==='attack')
      let change=null
      if(score.win){
        const win=evidence(t,proof,'muster-'+method,file,link,data,score)
        if(verify||!existsSync(join(path,name+'.json')))assert.deepEqual(simulate(M,src,model,mode),game)
        write(path,name,{link,request,win},verify)
        if(better(t.score,score)){
          change=t.score.win?'refine':'gain'
          Object.assign(t,win)
        }
      }
      const result={id,method,link,score,change,pilot:plan.pilot.includes(id),players:t.players,
        repairs:repairs.length,firstWind:wind[0]?.[1]??null,wind:wind.length,firstAttack:attack[0]?.[1]??null,
        attacks:attack.length,leaderHP:data.result.lordHP[t.seat]}
      log.push(result)
      const n=log.length
      if(change)console.log(JSON.stringify({n,...result}))
      if(n%9===0&&n<=18||n>18&&(n-18)%10===0||n===limit||n===plan.list.length){
        const place=join(dir,String(n)),report=measure(log),s=summary(rows)
        assert.equal(s.won,base.won+report.added.length)
        write(place,'rows',rows,verify)
        write(place,'attempts',log,verify)
        write(place,'summary',{key,hash:digest(rows),attempts:digest(log),...s,report},verify)
        console.log(JSON.stringify({n,won:s.won,complete:s.complete,...report}))
      }
    }
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{limit:{type:'string'},verify:{type:'boolean'}}})
  run({limit:Number(v.limit??Infinity),verify:v.verify})
}
