// Allocate one early defensive action chain in an otherwise unchanged
// unrestricted-town game. Recheck the current map BEFORE committing.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {frames,sense} from './mistvale-evolution-truce-frames.mjs'
import {forecast} from './mistvale-evolution-truce-radar.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {screen} from './mistvale-evolution-concert-post.mjs'
import {shelter} from './mistvale-evolution-concert-shelter.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['truce-play','truce-games','truce-radar','truce-frames','truce-survey',
  'concert-post','concert-shelter','rendezvous-play','sentry-atlas','beacon-orders','campaign-stats']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='truce-early/'+revision
const id=t=>t.i+'/'+t.seat
export function alert(p,scores){
  return !p.town&&scores.danger>=.25&&scores.victory<.5
}
export function early(M,ctx,intent,model,record){
  const P=masked(M),base=truce(M,ctx,intent,()=>'base')
  let last,spent=false
  return live=>{
    const round=live.round,now=sense(P,live,last)
    if(!now)return base(live)
    last=now.state
    const scores=forecast(model,now.p)
    if(spent||!alert(now.p,scores))return base(live)
    const note={round,p:now.p,scores,sent:[]}
    record(note)
    let driver
    function send(action,reason){
      const e={action,reason,round,stage:'early'}
      note.sent.push(e)
      ctx.notify(e)
      spent=true
      return action
    }
    return {next(v=live){
      if(!driver&&note.sent.length<7){
        const s=P.v4Visible(v),lord=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
        const done=note.sent.some(t=>t.action.kind!=='economy')
        if(lord&&!lord.z&&!lord.transport&&!done){
          const safe=shelter(P,v)
          if(safe)return send(safe.move,'avoid')
          const plan=screen(P,s,lord),buy=plan.recruit()
          if(buy?.action.kind==='recruit'||buy?.action.kind==='economy'&&P.economy.quote(s,buy.action))
            return send(buy.action,'screen')
          const move=plan.retreat()
          if(move?.score>=5)return send(move.action,'terrain')
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
function setup(){
  const db=survey(),g=frames(),intent=frozen()
  const plan={revision,source:db.key,models:db.summary.models,intent:intent.seal.key,engine:environment()}
  const key=digest(plan),dir=join(home,'early',key)
  return {db,g,key,dir,plan}
}
export function panel(){
  const {key,dir,plan}=setup(),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual(get(dir,'plan'),plan)
  assert.equal(key,summary.key)
  assert.equal(digest(rows),summary.hash)
  return {key,dir,rows,summary}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({key,dir,t,model,first,verify})=>{
    const {index,i,seat,players,terrain}=t,base=t.source
    const row={index,i,seat,players,terrain,results:{base,early:base},trials:{},wins:[]}
    if(!first)return row
    const src=fetch(t),old=baseline(t,src).data
    const request=digest([key,t,src.proof,src.env.config.policy,model,first])
    const file=join(dir,'trials',i+'-'+seat+'.json.gz')
    const replay=()=>{
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,early(M,team,intent,model,e=>log.push(e)),r=>repairs.push(r))
      })
      return {data,log,repairs}
    }
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,link,game}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const {data,log,repairs}=game
    assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
    assert.deepEqual(log[0].p,first.p)
    const offset=data.events.find(e=>e.stage==='early')?.offset??old.trace.length
    assert.ok(offset>=first.offset)
    assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
    for(const e of data.events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    assert.deepEqual(data.events.filter(e=>e.stage==='early').map(({offset,...e})=>e),log.flatMap(t=>t.sent))
    const result=terminal(data,seat)
    if(base.win!==result.win||repairs.length)assert.deepEqual(replay(),game)
    if(result.win&&result.hash!==base.hash)row.wins.push(evidence(t,src.proof,'early',file,link,data,result))
    row.results.early=result
    row.trials.early={link,log,repairs:repairs.length}
    return row
  })
}
if(isMainThread&&import.meta.main){
  const {db,g,key,dir,plan}=setup(),verify=process.argv.includes('--verify')
  write(dir,'plan',plan,verify)
  const source=new Map(g.rows.map(t=>[id(t),t]))
  const jobs=[]
  for(let n=34;n<=42;n++)for(const t of design(n).tasks){
    const model=db.models[n-1],row=source.get(id(t))
    assert.deepEqual([t.source,t.terrain],[row.base,row.terrain])
    if(row.frames[0].p.town)continue
    const first=row.frames.find(f=>alert(f.p,forecast(model,f.p)))
    jobs.push({key,dir,t,model,first,verify})
  }
  assert.equal(jobs.length,162)
  console.log(JSON.stringify({key,eligible:jobs.filter(t=>t.first).length}))
  const rows=await batch(url,tag,jobs,null,Number(process.env.TRUCE_WORKERS||3))
  const summary={key,hash:digest(rows),play:report(rows,['base','early']),repairs:rows.reduce((s,t)=>s+(t.trials.early?.repairs??0),0),
    flips:rows.filter(t=>t.results.early.win&&!t.results.base.win).map(id),
    drops:rows.filter(t=>!t.results.early.win&&t.results.base.win).map(id)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({...summary,play:summary.play.all}))
}
