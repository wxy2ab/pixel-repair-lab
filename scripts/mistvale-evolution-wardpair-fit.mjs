// Score choices on the archived continuations, training only after the
// whole map batch. This is a retrospective training panel, not a test.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version,root} from './mistvale-evolution-jobs.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {attempts} from './mistvale-evolution-pivot-learn.mjs'
import {elite,totals} from './mistvale-evolution-pivot-elite.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,book,stats} from './mistvale-evolution-wardpair-games.mjs'
import {deploy,learn,player,features,predict} from './mistvale-evolution-wardpair-learn.mjs'

const catalog='e82c964b1dc370c681d207d36b7dcb4826c29ad15eb17942a152aeb020e10796'
const revision=version([import.meta.url,...['wardpair-games','wardpair-learn','pivot-learn','pivot-elite',
  'campaign-stats','sentry-atlas','council-games','rendezvous-play','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
const arms=['pair','short','release','learned']
function proposal(db,t){
  const {link,request,game}=packed(join(db.dir,'pair',t.i+'-'+t.seat+'.json.gz'))
  assert.equal(link,digest([request,game]))
  assert.equal(link,t.trials.pair.link)
  const e=game.log[0]
  assert.equal(Boolean(e),Boolean(t.point))
  if(!e)return null
  assert.deepEqual([e.pair,e.round,e.lanes],[t.point.pair,t.point.round,t.point.lanes])
  return features(e,t.players)
}
export function retry(r,prediction){
  return Object.fromEntries(arms.map(k=>{
    const name=k==='learned'?prediction?.order[0]:k
    // No proposal implies the same deterministic continuation, with no
    // new simulation needed even if the baseline lost.
    const s=prediction?attempts(r,'base',name):{...r.base,used:['base']}
    return [k,s]
  }))
}
function controls(M,getSource,t,p,net){
  const {proof,env}=getSource(t),choices=[],repairs=[]
  const intent=frozen().model.x
  const data=match(M,proof,ctx=>deploy(M,parent(ctx,env.config.policy),intent,player(net),
    event=>choices.push(event),event=>repairs.push(event)))
  assert.deepEqual(choices,p.x?[{x:p.x,choice:p.prediction.play}]:[])
  const score=terminal(data,t.seat)
  assert.deepEqual(score,t.results[p.prediction?.play??'base'])
  assert.deepEqual(repairs,[])
  return {index:t.index,i:t.i,seat:t.seat,action:p.prediction?.play??'base',hash:score.hash}
}
function compare(rows){
  const play=report(rows,['base','short','release','pair','learned'])
  const reruns=rows.map(t=>({...t,results:retry(t.results,t.prediction)}))
  const search=report(reruns,arms)
  const effort=Object.fromEntries(arms.map(k=>[k,{
    trials:reruns.reduce((n,t)=>n+t.results[k].used.length,0),
    actions:reruns.reduce((n,t)=>n+t.results[k].actions,0)}]))
  const triggered=rows.filter(t=>t.prediction)
  const choices=Object.groupBy(triggered,t=>t.prediction.play)
  const count=g=>Object.fromEntries(Object.entries(g).map(([k,v])=>[k,v.length]))
  return {play,search,effort,choices:count(choices),
    retry:count(Object.groupBy(triggered.filter(t=>!t.results.base.win),t=>t.prediction.order[0]))}
}
function merge(rows,dir,verify,fetch){
  const folder=join(home,'../pivot/catalog',catalog)
  const old=get(folder,'rows'),s=get(folder,'summary')
  assert.equal(s.hash,digest(old))
  assert.equal(s.key,catalog)
  const seen=new Map(rows.map(t=>[id(t),t])),added=[]
  const combined=old.map(t=>{
    const u=seen.get(id(t))
    if(!u)return t
    seen.delete(id(t))
    assert.deepEqual([t.index,t.terrain,t.baseline],[u.index,u.terrain,u.results.base])
    if(verify&&u.wins.length){
      const {proof}=fetch(t)
      for(const w of u.wins){
        const file=join(root,w.witnessed.path),{request,game,link}=packed(file)
        assert.equal(link,digest([request,game]))
        assert.deepEqual(w,evidence(t,proof,w.arm,file,link,game.data,w.score))
      }
    }
    const best=elite([...t.wins,...u.wins])
    if(!t.wins.length&&best.wins.length)added.push([id(t),best.front])
    return {...t,attempts:t.attempts+Object.keys(u.trials).length,...best}
  })
  assert.equal(seen.size,0)
  write(dir,'archive',combined,verify)
  const file=join(dir,'wins.csv')
  const csv=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file',
    ...combined.flatMap(t=>t.wins.map(({arm,score:s,witnessed:w})=>[t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,
      +t.front.includes(arm),+(t.fastest===arm),+(t.safest===arm),s.hash,w.path].join(',')))].join('\r\n')+'\r\n'
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  const {n,maps,won,noSeat,allSeats,attempts,witnesses,several,tradeoffs}=totals(combined)
  return {hash:digest(combined),csv:digest(csv),before:s.won,added,n,maps,won,noSeat,allSeats,attempts,witnesses,several,tradeoffs}
}
export function run(through=35,verify=false){
  assert.ok(Number.isInteger(through)&&through>=33&&through<=40)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const blocks=Array.from({length:through-32},(_,j)=>book(33+j))
  const plan={through,catalog,revision,split:'search',sources:blocks.map(db=>[db.key,db.summary.hash])}
  const key=digest(plan),dir=join(home,'fit',key)
  write(dir,'plan',plan,verify)
  const fetch=input(),M=runtime(),restore=installKnownForts(M),checks=[],rows=[],terrains=new Set()
  let model={}
  try{
    for(const db of blocks){
      for(const terrain of new Set(db.rows.map(t=>t.terrain))){
        assert.ok(!terrains.has(terrain))
        terrains.add(terrain)
      }
      const forecasts=db.rows.map(t=>{
        const x=proposal(db,t)
        return {id:id(t),x,prediction:x?predict(model,x):null}
      })
      write(dir,'before-'+db.plan.n,{model:digest(model),forecasts},verify)
      const tested=new Set()
      for(const [j,t] of db.rows.entries()){
        const p=forecasts[j],k=p.prediction?.play??'base'
        if(!tested.has(k)){
          checks.push(controls(M,fetch,t,p,model))
          tested.add(k)
        }
        rows.push({...t,...p,results:{...t.results,learned:t.results[k]}})
      }
      model=learn(model,rows.slice(-db.rows.length))
      write(dir,'after-'+db.plan.n,model,verify)
    }
  }finally{restore()}
  const measures=stats(rows)
  const later=rows.filter(t=>t.index>33)
  const summary={key,checks,hash:digest(rows),measures,all:compare(rows),later:later.length?compare(later):null,
    archive:merge(rows,dir,verify,fetch),model:digest(model),player:digest(player(model))}
  write(dir,'rows',rows,verify)
  write(dir,'player',player(model),verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,archive:summary.archive,checks:checks.length,all:summary.all.play.all.arms,
    later:summary.later?.play.all.arms,search:summary.later?.search.all.arms,choices:summary.later?.choices}))
  return summary
}
if(import.meta.main)run(Number(process.argv[2]??35),process.argv.includes('--verify'))
