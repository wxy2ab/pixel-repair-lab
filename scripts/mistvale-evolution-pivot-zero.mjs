// Retry whole training boards with no winning seat. Before contact the
// commander sees only pressure by side. Renew that estimate every turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged,approach,local} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {follow} from './mistvale-evolution-pivot-policy.mjs'
import {home,get,design} from './mistvale-evolution-pivot-source.mjs'
import {elite,totals} from './mistvale-evolution-pivot-elite.mjs'
const revision=version([import.meta.url,...['pivot-elite','pivot-source','pivot-policy','detach-policy','maneuver-stage',
  'relief-mask','rendezvous-sight','maneuver-intent','council-games','beacon-orders','rendezvous-play',
  'sentry-atlas','outrider-wing','relief-budget','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const url=new URL(import.meta.url),tag='pivot-zero/'+revision
const variants=['muster','counter','weak','early','deploy','local','shared']
export function blanks(rows){
  const out=[]
  for(const group of Map.groupBy(rows,t=>t.terrain).values()){
    assert.equal(group.length,group[0].players)
    assert.equal(new Set(group.map(t=>t.seat)).size,group.length)
    if(group.every(t=>!t.wins.length))out.push(...group)
  }
  return out
}
export function aim(teams,arm){
  if(arm==='weak')return teams.toSorted((a,b)=>a.press-b.press)
  return teams
}
function simulate(M,src,intent,arm){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy),P=masked(M),history=[]
    const fixed=['deploy','local'].includes(arm)
    const base=staged(P,team,intent,fixed?arm:'both')
    let at,contact=false
    const plan=v=>{
      const r=v.round
      if(fixed||contact||r>12||at&&r>=at+4)return base(v)
      history.push(sighting(M,v))
      if(history.length>3)history.shift()
      if(r<(arm==='early'?1:3))return base(v)
      if(local(P,v)){contact=true;return base(v)}
      const teams=intentions(intent,history)
      if(!at&&arm!=='early'&&!approach(teams).length)return base(v)
      at??=r
      const aims=aim(teams,arm)
      log.push({round:r,aims})
      return follow(M,team,v,{aims,change:{side:-1}},['early','muster'].includes(arm)?'reinforce':'drive')
    }
    const start=arm==='shared'?v=>team.fallback(v):finish(M,team,plan,()=>{})
    return checked(M,team,start,t=>repairs.push(t))
  })
  return {data,log,repairs}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,arm,verify,cycle})=>{
    const src=fetch(t),{proof,env}=src
    const request=digest([key,proof,env.config.policy,arm])
    const file=join(dir,arm,t.i+'-'+t.seat+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=simulate(M,src,intent,arm)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,game,link}=packed(file),{data,log,repairs}=game
    assert.equal(q,request)
    assert.equal(digest([q,game]),link)
    const old=packed(join(home,'../detach/cycle',cycle,'staged',t.i+'-'+t.seat+'.json.gz')).game.data
    assert.deepEqual(terminal(old,t.seat),t.baseline)
    assert.equal(data.combat,old.combat)
    assert.equal(data.terrain,t.terrain)
    const cut=log[0]?.round??null
    if(!['shared','deploy','local'].includes(arm)){
      if(cut===null)assert.equal(data.hash,old.hash)
      else{
        const offset=old.trace.findIndex(([k,r])=>k===t.seat&&r===cut)
        assert.ok(offset>=0)
        assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
      }
    }
    const score=terminal(data,t.seat)
    const win=score.win?evidence(t,proof,'zero-'+arm,file,link,data,score):null
    if(verify||win)assert.deepEqual(simulate(M,src,intent,arm),game)
    return {i:t.i,seat:t.seat,arm,link,cut,changed:data.hash!==old.hash,score,win,repairs:repairs.length}
  })
}
export async function run(source,verify=false){
  assert.match(source,/^[a-f0-9]{64}$/)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=join(home,'elite',source),summary=get(prior,'summary'),raw=get(prior,'rows')
  assert.equal(digest(get(prior,'plan')),source)
  assert.equal(digest(raw),summary.hash)
  const tasks=blanks(raw)
  const cycles=Object.fromEntries([...new Set(tasks.map(t=>t.index))].map(n=>[n,design(n).plan.cycle]))
  const plan={revision,source,prior:digest(summary),variants,cycles,intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'zero',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=tasks.flatMap(t=>variants.filter(k=>k!=='weak'||t.players>2)
      .map(arm=>({t,dir,key,arm,verify,cycle:cycles[t.index]})))
    console.log(JSON.stringify({key,seats:tasks.length,n:jobs.length}))
    const trials=jobs.length?await batch(url,tag,jobs,null,Number(process.env.PIVOT_WORKERS||4)):[]
    const rows=raw.map(t=>{
      const games=trials.filter(r=>r.i===t.i&&r.seat===t.seat)
      return {...t,attempts:t.attempts+games.length,...elite(t.wins.concat(games.filter(r=>r.win).map(r=>r.win)))}
    })
    const covered=totals(rows)
    const arms=variants.map(arm=>{
      const block=trials.filter(t=>t.arm===arm)
      return {arm,n:block.length,changed:block.filter(t=>t.changed).length,
        wins:block.filter(t=>t.win).map(t=>[t.i,t.seat,t.cut,t.score.rounds,t.score.losses])}
    })
    const report={key,hash:digest(rows),games:digest(trials),arms,n:trials.length,
      repairs:trials.reduce((n,t)=>n+t.repairs,0),won:covered.won,added:covered.won-summary.won,
      maps:covered.maps,allSeats:covered.allSeats,noSeat:covered.noSeat,witnesses:covered.witnesses,
      gaps:[...new Set(blanks(rows).map(t=>t.i))]}
    write(dir,'trials',trials,verify)
    write(dir,'rows',rows,verify)
    write(dir,'summary',report,verify)
    console.log(JSON.stringify(report))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv[2],process.argv.includes('--verify'))
