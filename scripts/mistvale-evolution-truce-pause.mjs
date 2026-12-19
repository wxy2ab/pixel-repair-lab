// Loss-directed offline search. The pivot is located on a completed game.
// Reproduce its entire prefix, with AI memory, then drop ONE turn suffix.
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
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {open} from './mistvale-v138-ffa.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['truce-games','truce-play','sentry-atlas','fork-play','rendezvous-play',
  'maneuver-intent-fit','beacon-orders','council-games','pivot-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='truce-pause/'+revision
export const prior='8f199839c40d194569dfe557088ab1ddc76824bc8417ad79a9cbc7db00fa966b'
export function origin(){
  const dir=join(home,'../concert/late',prior),s=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(prior,digest(get(dir,'plan')))
  assert.equal(s.key,prior)
  assert.equal(s.hash,digest(rows))
  return rows
}
export function cuts(entries,leader,leaders,free){
  const actions=entries.filter(t=>t.action.kind!=='end')
  const hit=actions.find(t=>t.action.kind==='attack'&&leaders.includes(t.action.target))
  const use=free&&actions.find(t=>t.action.kind==='use'&&['elixir','tailwind'].includes(t.action.item))
  const attack=actions.find(t=>t.round>=4&&t.action.kind==='attack')
  const expose=actions.findLast(t=>t.round>=3&&t.action.kind==='move'&&t.action.id===leader)
  const first=use&&(!hit||use.offset<hit.offset)?use:hit||attack||expose||actions.at(-1)
  if(!first)return []
  const kind=first===use?'travel':first===hit?'leader':first===attack?'contact':first===expose?'move':'last'
  const out=[{...first,kind}]
  // A second try preserves the previous turn's reserves before upkeep.
  const earlier=actions.filter(t=>t.round===first.round-1)
  const hold=earlier.find(t=>['economy','recruit','use','equip'].includes(t.action.kind))??earlier[0]
  if(hold)out.push({...hold,kind:'reserve'})
  return out
}
function opportunities(t,config,old){
  const g=open(config)
  try{
    const leaders=g.s.units.filter(u=>u.type==='leader').map(t=>t.id)
    const entries=[]
    for(const [offset,[seat,round,action]] of old.trace.entries()){
      if(seat!==t.seat)continue
      entries.push({offset,round,own:entries.length,action})
    }
    // Losses can generate orphan turns. Never request a cut after elimination.
    const boss=g.s.units.find(u=>u.type==='leader'&&u.side===t.seat)
    assert.ok(boss)
    const candidates=cuts(entries,boss.id,leaders,!config.townLimits?.actions)
    if(!candidates.length)return []
    const valid=[]
    g.s.rng=g.s.rng>>>0
    for(let j=0;j<=candidates[0].offset;j++){
      const cut=candidates.find(c=>c.offset===j)
      if(cut&&g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))valid.unshift(cut)
      if(j<candidates[0].offset)assert.ok(g.act(old.trace[j][2]))
    }
    return valid
  }finally{g.dispose()}
}
function runOne(M,src,intent,cut){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    let events=[],own=0
    const driver=truce(M,{...team,notify:e=>events.push(e)},intent,()=>'base')
    return checked(M,team,live=>{
      const d=driver(live)
      return {next(v){
        events=[]
        const a=d.next(v)
        if(log.length===0&&v.round===cut.round&&own===cut.own){
          assert.deepEqual(a,cut.action)
          log.push(cut)
          return {kind:'end'}
        }
        own++
        for(const e of events)team.notify(e)
        return a
      }}
    },r=>repairs.push(r))
  })
  return {data,log,repairs}
}
export function validate(t,old,cut,game){
  const {data,log}=game,{offset,round,action}=cut
  assert.deepEqual(log,[cut])
  assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
  assert.deepEqual(old.trace[offset],[t.seat,round,action])
  assert.notEqual(action.kind,'end')
  assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
  assert.deepEqual(data.trace[offset],[t.seat,round,{kind:'end'}])
  for(const e of data.events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  return terminal(data,t.seat)
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,seat,players,index,terrain}=t
    const trials={},wins=[],results={base:t.source}
    for(const cut of opportunities(t,src.proof.row.config,old)){
      const arm=cut.kind,request=digest([key,t,src.proof,src.env.config.policy,cut])
      const file=join(dir,arm,i+'-'+seat+'.json.gz')
      const replay=()=>runOne(M,src,intent,cut)
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=replay()
        validate(t,old,cut,game)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {request:q,link,game}=packed(file)
      assert.equal(q,request)
      assert.equal(link,digest([request,game]))
      const result=validate(t,old,cut,game)
      trials[arm]={cut,link,repairs:game.repairs.length}
      results[arm]=result
      if(result.win){
        assert.deepEqual(replay(),game)
        wins.push(evidence(t,src.proof,'pause-'+arm,file,link,game.data,result))
        break
      }
    }
    return {i,seat,players,index,terrain,trials,results,wins}
  })
}
function setup(){
  const previous=origin(),keys=new Set(previous.filter(t=>!t.wins.length).map(t=>t.i+'/'+t.seat))
  const tasks=Array.from({length:10},(_,j)=>design(j+33)).flatMap(g=>g.tasks)
    .filter(t=>keys.has(t.i+'/'+t.seat))
  assert.equal(keys.size,tasks.length)
  assert.ok(tasks.every(t=>!t.source.win))
  const plan={revision,prior,before:digest(previous),tasks:digest(tasks),intent:frozen().seal.key,engine:environment()}
  const key=digest(plan),dir=join(home,'pause',key)
  return {dir,key,plan,tasks}
}
export function paused(){
  const o=setup(),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(get(o.dir,'plan'),o.plan)
  assert.equal(o.key,summary.key)
  assert.equal(digest(rows),summary.hash)
  return {...o,summary,rows}
}
if(isMainThread&&import.meta.main){
  const verify=process.argv.includes('--verify'),{key,plan,tasks,dir}=setup()
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n:tasks.length}))
    const rows=await batch(url,tag,tasks.map(t=>({key,t,dir,verify})),null,Number(process.env.TRUCE_WORKERS||2))
    const trials=rows.flatMap(t=>Object.values(t.trials))
    const summary={key,hash:digest(rows),trials:trials.length,seats:rows.length,
      repairs:trials.reduce((a,t)=>a+t.repairs,0),added:rows.filter(t=>t.wins.length).map(t=>[t.i,t.seat,t.wins[0].arm])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
