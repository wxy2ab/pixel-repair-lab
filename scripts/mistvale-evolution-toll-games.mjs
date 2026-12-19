import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {control,weights} from './mistvale-evolution-toll-driver.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {sense} from './mistvale-evolution-truce-frames.mjs'
import {risk,response} from './mistvale-evolution-toll-position.mjs'

export const home=join(root,'training/mistvale/evolution/toll')
export const id=t=>t.i+'/'+t.seat
const previous='badf6ffaa176b92d518b82789f7cb534c794f39497736f1103478101bad3e7f8'
export function prior(){
  const dir=join(home,'../ledger/final',previous)
  const summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(summary.key,previous)
  assert.equal(digest(get(dir,'plan')),previous)
  assert.equal(summary.hash,digest(rows))
  assert.equal(rows.filter(t=>t.wins.length).length,472)
  return {dir,rows,key:previous,summary}
}
const url=new URL(import.meta.url)
const revision=version([url.href,...['toll-driver','toll-position','truce-frames','truce-survey','truce-radar',
  'concert-shelter','crossfire-policy','contact-field','adapt-situation','adapt-play','truce-play','council-games',
  'rendezvous-play','detach-policy','detach-lanes','pressure-hold','sentry-atlas','campaign-stats','beacon-orders',
  'relief-mask','known-forts','pivot-source','fork-source','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='toll-games/'+revision

// The only opportunity to diverge is at an end command. Scan up to
// the first override, completing replay to check the entire baseline.
function branch(P,t,src,old,model,mode,start){
  let last,forecast,first
  scan({proof:src.proof,base:{...old,win:t.source.win}},({first:initial,round,offset,view,action})=>{
    if(first)return
    if(initial){
      const q=sense(P,view,last)
      forecast=q&&risk(model,q.p)
      if(q)last=q.state
    }
    if(!forecast||action.kind!=='end'||round<start||mode==='flight'&&round>=start+4)return
    const step=response(P,view,forecast,new Set(),mode)
    if(step)first={round,offset,forecast,step}
  },['turn','end'])
  return first??null
}
export function play(M,src,intent,model,mode,start){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,control(M,team,{intent},e=>log.push(e),model,mode,start),e=>repairs.push(e))
  })
  return {data,log,repairs}
}
export function check(t,old,game,q){
  const {data,log}=game
  assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  const sent=data.events.filter(e=>e.stage==='toll')
  assert.deepEqual(sent.map(t=>[t.round,t.reason,t.action]),log.filter(t=>t.step).map(t=>[t.round,t.step.reason,t.step.action]))
  if(!q)assert.deepEqual(data.trace,old.trace)
  else{
    assert.deepEqual(data.trace.slice(0,q.offset),old.trace.slice(0,q.offset))
    assert.deepEqual(old.trace[q.offset].slice(0,2),[t.seat,q.round])
    assert.equal(old.trace[q.offset][2].kind,'end')
    assert.equal(sent[0].offset,q.offset)
    assert.deepEqual(log.find(t=>t.step).step,q.step)
  }
  return terminal(data,t.seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),P=masked(M),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,model,mode,start,arm})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,terrain,seat}=t
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,model,mode,start,arm])
    const replay=()=>play(M,src,intent,model,mode,start)
    const locate=()=>branch(P,t,src,old,model,mode,start)
    if(!existsSync(file)){
      assert.ok(!verify)
      const point=locate(),game=point?replay():null
      if(game)check(t,old,game,point)
      compress(file,{game,point,request,link:digest([request,game,point])})
    }
    const {game,point,link,request:q}=packed(file)
    assert.equal(request,q)
    assert.equal(link,digest([request,game,point]))
    assert.equal(!!game,!!point)
    if(verify)assert.deepEqual(locate(),point)
    const r=game?check(t,old,game,point):t.source
    if(verify&&game&&(r.win!==t.source.win||game.repairs.length))assert.deepEqual(replay(),game)
    const wins=r.win&&r.hash!==t.source.hash?[evidence(t,src.proof,arm,file,link,game.data,r)]:[]
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:r},wins,trials:{[arm]:{link,start,
      first:point,repairs:game?.repairs.length??0,steps:game?.log.filter(t=>t.step).map(t=>[t.round,t.step.reason])??[]}}}
  })
}
function setup(scope){
  const db=prior(),{models,key:source}=survey()
  for(const k of ['win','attack'])assert.deepEqual(weights[k],models[42][k])
  const tasks=new Map(Array.from({length:10},(_,j)=>design(j+33)).flatMap(s=>s.tasks.map(t=>[id(t),t])))
  assert.equal(tasks.size,540)
  const all=db.rows.filter(t=>scope==='core'?!t.wins.length||t.index>=41:t.index>=34&&t.index<=40&&t.wins.length)
  assert.ok(['core','rest'].includes(scope))
  const jobs=all.map(o=>({t:tasks.get(id(o)),model:models[Math.max(33,o.index-1)],mode:'toll',start:0,arm:'toll'}))
  const plan={revision,engine:environment(),scope,prior:db.key,source,intent:frozen().seal.key,
    train:'n-1, except warm-up 33 for offline recovery only',jobs:digest(jobs),seats:all.map(id)}
  const key=digest(plan),dir=join(home,scope,key)
  return {dir,plan,key,jobs}
}
export function book(scope){
  const g=setup(scope),summary=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.equal(summary.key,g.key)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(rows.map(id),g.plan.seats)
  return {...g,summary,rows}
}
export async function playJobs({dir,plan,key,jobs},verify,threads){
  write(dir,'plan',plan,verify)
  console.log(JSON.stringify({key,count:jobs.length}))
  return batch(url,tag,jobs.map(t=>({...t,key,dir,verify})),null,threads)
}
export async function run(scope,verify=false,threads=4){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const g=setup(scope),{key,dir}=g,release=verify?()=>{}:lock(dir)
  try{
    const rows=await playJobs(g,verify,threads)
    const trials=rows.map(t=>t.trials.toll),steps=trials.flatMap(t=>t.steps)
    const modes=Object.fromEntries(Object.entries(Object.groupBy(steps,t=>t[1])).map(([k,v])=>[k,v.length]))
    const complete=scope==='core'?rows.filter(t=>t.index>=41):rows.concat(book('core').rows).filter(t=>t.index>=34)
    assert.equal(complete.length,scope==='core'?108:486)
    const summary={key,hash:digest(rows),trials:rows.length,modes,changed:trials.filter(t=>t.first).length,
      repairs:trials.reduce((s,t)=>s+t.repairs,0),play:report(complete,['base','toll'])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv[2],process.argv.includes('--verify'),Number(process.env.TOLL_WORKERS||4))
