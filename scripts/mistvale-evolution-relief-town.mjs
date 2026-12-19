// Same 30 difficult training seats, three predeclared post-burst choices.
// No old, partially observed volley is used as a control.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {design} from './mistvale-evolution-relief-next.mjs'
import {release} from './mistvale-evolution-relief-resupply.mjs'
const revision=version([import.meta.url,...['resupply','hard-hire','next','public','clear'].map(t=>'mistvale-evolution-relief-'+t+'.mjs')])
const home=join(root,'training/mistvale/evolution/relief')
const anchor='9ac398cd0c846d1f87e37f740c84f5d263aa469f85043f4606f34461b9eddeaf'
const methods=['continue','return','heroes']
const key=t=>t.i+'/'+t.seat
function play(M,src,model,k){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,release(M,team,model,k,log),t=>repairs.push(t))
  })
  return {log,data,repairs}
}
export function stats(log){
  const metrics={}
  for(const k of methods){
    const sum=f=>log.reduce((n,t)=>n+Number(f(t[k],t.continue)),0)
    metrics[k]={won:sum(t=>t.score.win),gained:sum((t,a)=>t.score.win&&!a.score.win),
      lost:sum((t,a)=>!t.score.win&&a.score.win),actions:sum(t=>t.score.actions),
      changed:sum((t,a)=>t.score.hash!==a.score.hash),wind:sum(t=>t.wind),hires:sum(t=>t.hires)}
  }
  return {n:log.length,metrics}
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=design(),path=join(home,'clear',anchor),meta=read(join(path,'summary.json')),rows=read(join(path,'rows.json'))
  assert.equal(digest(read(join(path,'plan.json'))),anchor)
  assert.equal(meta.key,anchor)
  assert.equal(digest(rows),meta.hash)
  const byId=new Map(rows.map(t=>[key(t),t]))
  const plan={revision,source:digest(meta),jobs:db.plan.jobs.flat(),parent:digest(db.plan),methods}
  const stamp=digest(plan),dir=join(home,'town',stamp)
  const M=runtime(),get=input(),unlock=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  const log=[]
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir}))
    for(const id of plan.jobs){
      const t=byId.get(id),src=get(t),{proof,env}=src,{i,seat}=t
      assert.deepEqual([proof.row.split,proof.row.rival,proof.row.config.victory,proof.row.terrain,proof.row.seat],
        ['search','v1312','leaders',t.terrain,seat])
      const cap=proof.row.config.townLimits.actions
      assert.ok(cap>=1&&cap<=4)
      const item={id,cap,players:t.players}
      let original
      for(const method of methods){
        const request=digest([stamp,proof,env.config.policy,method]),folder=join(dir,method),name=i+'-'+seat
        const file=join(folder,name+'.json.gz')
        if(!existsSync(file)){
          assert.ok(!verify)
          const game=play(M,src,db.model,method)
          compress(file,{request,game,link:digest([request,game])})
        }
        const {game,request:stored,link}=packed(file)
        assert.equal(request,stored)
        assert.equal(link,digest([request,game]))
        const {data}=game,score=terminal(data,seat),burst=game.log.find(t=>t.release)?.release??null
        assert.equal(data.terrain,t.terrain)
        original??=data
        if(!burst)assert.equal(data.hash,original.hash)
        else{
          assert.ok(original.events.some(e=>e.round===burst&&e.action.item==='tailwind'))
          const before=d=>d.trace.filter(([,r])=>r<=burst)
          assert.deepEqual(before(data),before(original))
        }
        const own=data.trace.filter(([k])=>k===seat)
        const count=f=>own.filter(([,,a])=>f(a)).length
        item[method]={link,burst,score,wind:count(t=>t.kind==='use'&&t.item==='tailwind'),
          hires:count(t=>t.kind==='hireHero'),recruits:count(t=>t.kind==='recruit'),attacks:count(t=>t.kind==='attack')}
        if(score.win){
          const win=evidence(t,proof,'town-'+method,file,link,data,score)
          if(verify||!existsSync(join(folder,name+'.json')))assert.deepEqual(play(M,src,db.model,method),game)
          write(folder,name,{request,link,win},verify)
          if(better(t.score,score))Object.assign(t,win)
        }
      }
      log.push(item)
      const place=join(dir,String(log.length)),s=summary(rows),report=stats(log)
      write(place,'rows',rows,verify)
      write(place,'attempts',log,verify)
      write(place,'summary',{key:stamp,hash:digest(rows),attempts:digest(log),...s,report},verify)
      console.log(JSON.stringify({n:log.length,won:s.won,complete:s.complete,wins:methods.map(k=>report.metrics[k].won)}))
    }
    const csv=['map,seat,players,winning_route,rounds,losses,trace_hash',...rows.map(t=>[t.i,t.seat,t.players,
      ...(t.score.win?[t.arm,t.score.rounds,t.score.losses,t.score.hash]:['','','',''])].join(','))].join('\r\n')+'\r\n'
    const file=join(dir,'seats.csv')
    if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
    else writeFileSync(file,csv,{flag:'wx'})
  }finally{undo();unlock()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
