// Train from complete, paired map blocks, with a separate choice of the
// first strategy to try on the next board. No update between rotated seats.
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
import {setup as prior} from './mistvale-evolution-relief-fleet.mjs'
import {bearing} from './mistvale-evolution-relief-bearing.mjs'

const revision=version([import.meta.url,'mistvale-evolution-relief-budget.mjs','mistvale-evolution-relief-bearing.mjs'])
const key=t=>t.i+'/'+t.seat
const methods=['budget','bearing']
export function order(model,players){
  if(players===2)return ['budget']
  const value=m=>{
    const t=model[players]?.[m]
    return t?(t.wins+1)/(t.actions+3000):1/3000
  }
  return methods.slice().sort((a,b)=>value(b)-value(a))
}
export function learn(model,block){
  assert.ok(block.length&&new Set(block.map(t=>t.terrain)).size===1)
  const out=structuredClone(model)
  for(const {players,choices} of block){
    assert.deepEqual(Object.keys(choices).sort(),order(model,players).sort())
    const group=out[players]??={}
    for(const [k,t] of Object.entries(choices)){
      const a=group[k]??={n:0,wins:0,actions:0}
      a.n++;a.wins+=Number(t.score.win);a.actions+=t.score.actions
    }
  }
  return out
}
export function setup(){
  const db=prior(),path=join(db.dir,'148')
  const base=read(join(path,'summary.json')),rows=read(join(path,'rows.json'))
  const log=read(join(path,'attempts.json'))
  assert.equal(base.key,digest(db.plan))
  assert.equal(base.hash,digest(rows))
  assert.equal(base.attempts,digest(log))
  const jobs=log.filter(t=>t.method==='muster'&&!t.pilot)
  // The pilot and the entire timing sweep are excluded from learning.
  const map=new Map(rows.map(t=>[key(t),t.terrain]))
  const groups=[...Map.groupBy(jobs,t=>map.get(t.id)).values()]
  assert.equal(jobs.length,60)
  const plan={revision,source:digest(base),jobs:groups.map(a=>a.map(t=>t.id)),model:db.plan.model,
    comparison:'same start, cap trading cycles, then permit a change of front. Training only, 60 seats.'}
  return {dir:join(db.dir,'adjust',digest(plan)),plan,base,rows,groups,model:db.model}
}
export function simulate(M,src,model,method){
  const {proof,env}=src,repairs=[],log=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    const start=bearing(M,team,model,method==='bearing',log)
    return checked(M,team,start,t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function inspect(log){
  const n=f=>log.filter(f).length
  const rate=k=>n(t=>t[k].win)
  const bench=(a,b)=>({change:n(t=>t[a].hash!==t[b].hash),
    gained:n(t=>!t[a].win&&t[b].win),lost:n(t=>t[a].win&&!t[b].win)})
  return {n:log.length,stopped:n(t=>t.choices.budget.stopped>0),redirected:n(t=>t.choices.bearing?.redirected),
    original:rate('original'),budget:rate('budget'),bearing:rate('bearing'),first:rate('first'),
    paid:log.reduce((n,t)=>n+t.first.actions,0),either:n(t=>t.budget.win||t.bearing.win),
    repairs:bench('original','budget'),direction:bench('budget','bearing'),
    before:log.reduce((n,t)=>n+t.original.actions,0),after:log.reduce((n,t)=>n+t.budget.actions,0)}
}
export function run({count=Infinity,verify=false}={}){
  assert.ok(count===Infinity||Number.isInteger(count)&&count>0)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,model,plan,groups,rows}=setup(),stamp=digest(plan)
  const get=input(),M=runtime(),release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  const byId=new Map(rows.map(t=>[key(t),t]))
  const log=[]
  let learned={}
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,blocks:groups.length}))
    for(const [j,group] of groups.slice(0,count).entries()){
      const block=[],before=digest(learned)
      for(const old of group){
        const {id,players}=old,t=byId.get(id),src=get(t),{proof,env}=src
        assert.deepEqual([proof.row.i,proof.row.seat,proof.row.terrain,proof.row.split,proof.row.rival,
          proof.row.config.victory],[t.i,t.seat,t.terrain,'search','v1312','leaders'])
        const priority=order(learned,players),choices={}
        for(const method of priority){
          const request=digest([stamp,method,proof,env.config.policy]),name=t.i+'-'+t.seat
          const path=join(dir,method),file=join(path,name+'.json.gz')
          if(!existsSync(file)){
            assert.ok(!verify)
            const game=simulate(M,src,model,method)
            compress(file,{request,game,link:digest([request,game])})
          }
          const {game,link,request:stored}=packed(file)
          assert.equal(request,stored)
          assert.equal(link,digest([request,game]))
          const {data,log:events}=game,score=terminal(data,t.seat)
          assert.equal(data.terrain,t.terrain)
          const stopped=events.filter(t=>t.stopTrade).length
          const redirected=events.filter(t=>t.changeFront).length
          if(!stopped&&!redirected)assert.deepEqual(score,old.score)
          let change=null
          if(score.win){
            const win=evidence(t,proof,'relief-'+method,file,link,data,score)
            if(verify||!existsSync(join(path,name+'.json')))assert.deepEqual(simulate(M,src,model,method),game)
            write(path,name,{request,link,win},verify)
            if(better(t.score,score)){
              change=t.score.win?'refine':'gain'
              Object.assign(t,win)
            }
          }
          choices[method]={score,stopped,redirected,link,change}
        }
        const first=choices[priority[0]].score,budget=choices.budget.score,bearing=choices.bearing?.score??budget
        block.push({id,players,terrain:t.terrain,before,priority,choices,first,budget,bearing,original:old.score})
      }
      learned=learn(learned,block)
      log.push(...block)
      const place=join(dir,String(j+1)),s=summary(rows),report=inspect(log)
      write(place,'attempts',log,verify)
      write(place,'rows',rows,verify)
      write(place,'summary',{key:stamp,hash:digest(rows),attempts:digest(log),learned,...s,report},verify)
      console.log(JSON.stringify({block:j+1,won:s.won,complete:s.complete,...report}))
    }
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  run({count:Number(v.count??Infinity),verify:v.verify})
}
