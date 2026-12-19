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
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {protect,shelter} from './mistvale-evolution-concert-shelter.mjs'
import {home,validate} from './mistvale-evolution-concert-games.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {open} from './mistvale-v138-ffa.mjs'

export const catalog='c4ba5d9e5ba2c464078f3e5c3ed87954175647f34dc7af62e4678438eeaa8b8b'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['concert-games','concert-shelter','concert-eval-audit',
  'contact-field','detach-lanes','detach-policy','relief-mask','pivot-source','council-games','known-forts','maneuver-stage',
  'beacon-orders','rendezvous-play','crossfire-policy','campaign-stats','sentry-atlas','fork-play',
  'maneuver-intent-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='shelter/'+revision
export function sample(M,t,src,old){
  const g=open(src.proof.row.config),P=masked(M)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,old.combat)
    const lord=g.s.units.find(u=>u.side===t.seat&&u.type==='leader').id
    const last=old.trace.findLastIndex(([seat])=>seat===t.seat)
    const incoming=old.trace.slice(last+1).filter(([k,,a])=>k!==t.seat&&a.target===lord&&a.kind==='attack').length
    const round=old.trace[last][1]
    const acted=old.trace.some(([k,r,a])=>k===t.seat&&r===round&&a.id===lord&&['move','skill','attack'].includes(a.kind))
    const outcome={incoming,round,acted}
    for(let offset=0;offset<=last;offset++){
      const [seat,r,action]=old.trace[offset]
      assert.equal(seat,g.side)
      assert.equal(r,g.s.round)
      if(seat===t.seat&&action.kind==='end'){
        const v=g.view()
        v.config.seed=0
        const proposal=shelter(P,v)
        if(proposal)return {point:{offset,round:r,proposal,action},outcome}
      }
      assert.ok(g.act(action))
    }
    return {point:null,outcome}
  }finally{g.dispose()}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {point,outcome}=sample(M,t,src,old)
    const {i,seat,players,index,terrain}=t
    const trials={},wins=[],results={base:t.source,shelter:t.source}
    const row={i,seat,players,index,terrain,point,outcome,trials,wins,results}
    if(!point)return row
    const file=join(dir,'shelter',i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,point])
    function play(){
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,protect(M,team,intent,e=>log.push(e)),r=>repairs.push(r))
      })
      return {log,repairs,data}
    }
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      validate(t,old,point,game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,link,game}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const result=validate(t,old,point,game)
    if(verify&&(result.win!==t.source.win||game.repairs.length))assert.deepEqual(play(),game)
    if(result.win)wins.push(evidence(t,src.proof,'concert-shelter',file,link,game.data,result))
    results.shelter=result
    trials.shelter={link,repairs:game.repairs.length,log:game.log}
    return row
  })
}
export function setup(n){
  const from=join(home,'../adapt/catalog',catalog),rows=get(from,'rows')
  assert.equal(digest(get(from,'plan')),catalog)
  assert.equal(digest(rows),get(from,'summary').hash)
  const src=design(n),all=n>=41
  const tasks=src.tasks.filter(t=>{
    const prior=rows.find(r=>t.i===r.i&&t.seat===r.seat)
    assert.deepEqual([prior.terrain,prior.baseline],[t.terrain,t.source])
    return all||!prior.wins.length
  })
  const plan={revision,n,all,engine:environment(),catalog,tasks,source:src.key,intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'shelter',key)
  return {key,dir,plan}
}
export function book(n){
  const o=setup(n),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(o.plan,get(o.dir,'plan'))
  assert.equal(summary.key,o.key)
  assert.equal(summary.hash,digest(rows))
  return {...o,rows,summary}
}
export async function run(n,verify=false,threads=2){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n,tasks:plan.tasks.length,all:plan.all}))
    const jobs=plan.tasks.map(t=>({t,key,dir,verify}))
    const rows=jobs.length?await batch(url,tag,jobs,null,threads):[]
    const actual=rows.filter(t=>t.point)
    const summary={key,hash:digest(rows),n,played:actual.length,seats:rows.length,
      gained:actual.filter(t=>!t.results.base.win&&t.results.shelter.win).map(t=>[t.i,t.seat]),
      dropped:actual.filter(t=>t.results.base.win&&!t.results.shelter.win).map(t=>[t.i,t.seat]),
      repairs:actual.reduce((s,t)=>s+t.trials.shelter.repairs,0),
      play:plan.all?report(rows,['base','shelter']):null}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    const {play,...info}=summary
    console.log(JSON.stringify(info))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.SHELTER_WORKERS||2))
