// More than two passes on the same failure. Keep every outcome, including
// wins that are dominated by an earlier replay. This is a training archive.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {sortie,methods} from './mistvale-evolution-relief-sortie.mjs'

const home=join(root,'training/mistvale/evolution/relief')
const anchor='88b2292b77977f0392b1d88385398c6a2d59874871180c3e4b50357c1b92a18d'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','../games/mistvale/engine.js',
  ...['relief-watch','relief-mask','relief-sortie','outrider-wing','outrider-column','maneuver-policy',
    'maneuver-stage','maneuver-intent','rendezvous-play','rendezvous-sight','beacon-orders','fork-play',
    'sentry-atlas','contact-field','pressure-hold','council-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const pilot=['432/1','483/1','420/1','390/1','381/1']
const key=t=>t.i+'/'+t.seat
export function queue(rows,attempts){
  const prior=Map.groupBy(attempts,t=>t.id)
  return rows.filter(t=>{
    const a=prior.get(key(t))
    return !t.score.win&&a?.length===2&&a.every((q,j)=>q.pass===j+1&&!q.score.win&&q.group===t.players+'/leaders')
  }).sort((a,b)=>{
    const rank=t=>pilot.includes(key(t))?pilot.indexOf(key(t)):-1
    const time=t=>Math.min(...prior.get(key(t)).map(q=>q.score.rounds))
    const pos=t=>rank(t)===-1?100+time(t):rank(t)
    return pos(a)-pos(b)||a.players-b.players||a.score.actions-b.score.actions
  })
}
export function setup(){
  const path=join(home,'ledger',anchor),base=read(join(path,'summary.json')),parent=read(join(path,'plan.json'))
  const rows=read(join(path,'rows.json')),attempts=read(join(path,'attempts.json'))
  assert.equal(digest(parent),anchor)
  assert.equal(base.key,anchor)
  assert.equal(digest(rows),base.hash)
  assert.equal(digest(attempts),parent.attempts)
  assert.equal(attempts.length,400)
  const jobs=queue(rows,attempts),stage=frozen()
  assert.deepEqual(jobs.slice(0,5).map(key),pilot)
  const plan={anchor,hash:base.hash,revision,model:stage.seal.key,pilot,methods,jobs:jobs.map(key),
    population:'training, leaders only, two earlier failed retries, original seats and v1312 rivals',
    comparison:'paired one/timed/blind on every job including wins, then vary stock on remaining failures',
    histories:'all methods on pilot, including unsuccessful preliminary defenses'}
  const dir=join(home,'revisit',digest(plan))
  return {plan,dir,rows,jobs,model:stage.model.x}
}
export function simulate(M,src,model,method){
  const {proof,env}=src,repairs=[],log=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    const start=sortie(M,team,model,method,log)
    return checked(M,team,start,t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function attempt(M,src,db,t,method,verify){
  const {proof,env}=src,{i,seat,terrain}=t,{dir,model,plan}=db
  assert.deepEqual([proof.row.i,proof.row.seat,proof.row.terrain,proof.row.split,proof.row.rival,
    proof.row.config.victory],[i,seat,terrain,'search','v1312','leaders'])
  const path=join(dir,method),name=i+'-'+seat,file=join(path,name+'.json.gz')
  const request=digest([digest(plan),proof,env.config.policy,method])
  if(!existsSync(file)){
    assert.ok(!verify)
    const game=simulate(M,src,model,method)
    compress(file,{request,game,link:digest([request,game])})
  }
  const {game,request:stored,link}=packed(file)
  assert.equal(stored,request)
  assert.equal(link,digest([request,game]))
  const {data,repairs}=game,score=terminal(data,seat)
  assert.equal(data.terrain,terrain)
  const our=data.trace.filter(([k])=>k===seat)
  const wind=our.filter(([,,a])=>a.kind==='use'&&a.item==='tailwind')
  const shots=our.filter(([,,a])=>a.kind==='attack')
  const result={id:key(t),method,link,score,repairs:repairs.length,players:t.players,
    refills:wind.length,firstWind:wind[0]?.[1]??null,attacks:shots.length,firstAttack:shots[0]?.[1]??null,
    leaderHP:data.result.lordHP[seat],pilot:pilot.includes(key(t))}
  let win
  if(score.win){
    win=evidence(t,proof,'relief-'+method,file,link,data,score)
    if(verify||!existsSync(join(path,name+'.json')))assert.deepEqual(simulate(M,src,model,method),game)
    write(path,name,{request,link,win},verify)
  }
  return {result,win}
}
export function tally(log){
  const rows=log.filter(t=>!t.pilot)
  const group=Map.groupBy(rows,t=>t.id)
  const totals=a=>({n:a.length,won:a.filter(t=>t.score.win).length,silent:a.filter(t=>!t.attacks).length,
    actions:a.reduce((n,t)=>n+t.score.actions,0)})
  const pairs=Array.from(group.values()).filter(t=>t.some(x=>x.method==='timed')&&t.some(x=>x.method==='blind'))
  const outcomes={n:pairs.length,changed:0,gain:0,loss:0}
  for(const pair of pairs){
    const t=pair.find(x=>x.method==='timed').score,b=pair.find(x=>x.method==='blind').score
    outcomes.changed+=Number(t.hash!==b.hash)
    outcomes.gain+=Number(t.win&&!b.win)
    outcomes.loss+=Number(!t.win&&b.win)
  }
  return {total:log.length,pilotWins:new Set(log.filter(t=>t.pilot&&t.score.win).map(t=>t.id)).size,
    other:group.size,otherWins:[...group.values()].filter(q=>q.some(t=>t.score.win)).length,
    methods:Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.method)).map(([k,v])=>[k,totals(v)])),outcomes}
}
export function run({limit=Infinity,verify=false}={}){
  assert.ok(limit===Infinity||Number.isInteger(limit)&&limit>0)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{plan,rows,dir,jobs}=db
  const M=runtime(),get=input(),release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  const log=[],base=rows.filter(t=>t.score.win).length
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,base,n:jobs.length}))
    const save=()=>{
      const path=join(dir,String(log.length)),s=summary(rows),report=tally(log)
      assert.equal(s.won,base+report.pilotWins+report.otherWins)
      const value={key:digest(plan),hash:digest(rows),attempts:digest(log),...s,report}
      write(path,'attempts',log,verify)
      write(path,'rows',rows,verify)
      write(path,'summary',value,verify)
      console.log(JSON.stringify({n:log.length,won:s.won,complete:s.complete,...report}))
    }
    const initial=jobs.slice(0,5),other=jobs.slice(5)
    const schedule=[...[...methods].map(m=>[m,initial]),...methods.slice(0,5).map(m=>[m,other])]
    for(const [method,batch] of schedule){
      for(const t of batch){
        if(batch===other&&['two','three'].includes(method)&&t.score.win)continue
        const {result,win}=attempt(M,get(t),db,t,method,verify)
        log.push(result)
        if(win&&better(t.score,win.score)){
          Object.assign(t,win)
          console.log(JSON.stringify({n:log.length,id:result.id,method,rounds:t.score.rounds,losses:t.score.losses}))
        }
        if(log.length%5===0||log.length===limit)save()
        if(log.length===limit)return
      }
    }
    if(log.length%5)save()
    write(dir,'seal',{key:digest(plan),hash:digest(rows),attempts:digest(log),n:log.length},verify)
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{limit:{type:'string'},verify:{type:'boolean'}}})
  run({limit:Number(v.limit??Infinity),verify:v.verify})
}
