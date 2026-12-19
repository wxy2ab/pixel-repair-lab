// Only intervene if the top threat disappears during the same allied turn.
// No callback receives the original commands or the post-game response.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
import {book} from './mistvale-evolution-crossfire-games.mjs'
import {decision} from './mistvale-evolution-crossfire-policy.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

export function watch(M,ctx,intent,arm,log){
  const P=masked(M),start=finish(M,ctx,staged(P,ctx,intent,'both'),()=>{})
  let seen=false
  return v=>{
    let driver=start(v),last,waiting,pending
    if(seen||v.round>35)return driver
    const send=action=>{
      ctx.notify({round:v.round,stage:'replan',action})
      return action
    }
    return {next(live=v){
      if(pending){
        const a=pending
        pending=null
        if(M.preview(P.v4Visible(live),a.id,a.target,a.attack))return send(a)
        log[0].blocked=true
      }
      if(waiting){
        if(!P.v4Visible(live).units.some(u=>u.id===waiting.base[0].id&&u.hp>0)){
          const p=decision(P,live,waiting.unit.id)
          waiting=null
          if(p?.hunt){
            log[0].updated=p
            driver=null
            if(arm==='respond'){
              if(!p.hunt.move)return send(p.hunt.attack)
              pending=p.hunt.attack
              return send(p.hunt.move)
            }
          }
        }
      }else if(!seen&&last?.kind==='attack'){
        const p=decision(P,live,last.id)
        if(p){
          seen=true
          log.push({first:p})
          if(p.hunt)waiting=p
        }
      }
      driver??=ctx.fallback(live)
      last=driver.next(live)
      return last
    }}
  }
}
const url=new URL(import.meta.url),revision=version([url.href,...['crossfire-source','crossfire-policy',
  'crossfire-refresh','crossfire-games','rendezvous-play','beacon-orders','sentry-atlas','maneuver-intent-fit',
  'known-forts','campaign-stats','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='crossfire-replan/'+revision,refresh='838d655a432ebc3c454d70f5e4a446fb7fdc183f362ee47ca40f0241acb3a630'
const arms=['respond','pass']
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({key,dir,t,arm,expected,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const play=()=>{
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,watch(M,team,intent,arm,log),r=>repairs.push(r))
      })
      return {data,repairs,log}
    }
    const request=digest([key,t,arm,src.proof,src.env.config.policy,expected])
    const file=join(dir,arm,t.i+'-'+t.seat+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      compress(file,{request,game,link:digest([request,game])})
    }
    const {game,link,request:q}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const {log,data,repairs}=game
    assert.deepEqual([data.combat,data.terrain],[old.combat,old.terrain])
    assert.equal(log.length,1)
    assert.deepEqual(log[0].first,t.point.proposal)
    assert.deepEqual(log[0].updated.hunt,expected)
    const sent=data.events.filter(e=>e.stage==='replan')
    const orders=arm==='pass'?[]:[expected.move,expected.attack].filter(Boolean)
    assert.deepEqual(sent.map(e=>e.action),orders)
    for(const e of sent)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
    const change=data.trace.findIndex((a,j)=>digest(a)!==digest(old.trace[j]??null))
    if(change>=0)assert.ok(change>t.point.offset&&data.trace[change][0]===t.seat)
    const offset=sent[0]?.offset??null
    if(offset!==null)assert.deepEqual(data.trace.slice(0,offset),old.trace.slice(0,offset))
    const result=terminal(data,t.seat)
    if(verify&&(result.win!==t.source.win||repairs.length))assert.deepEqual(play(),game)
    const win=result.win&&result.hash!==t.source.hash?
      evidence(t,src.proof,'replan-'+arm,file,link,data,result):null
    return {arm,link,change,offset,repairs:repairs.length,result,win}
  })
}
export async function run(verify=false){
  const d=join(home,'refresh',refresh),source=get(d,'rows')
  assert.equal(refresh,digest(get(d,'plan')))
  assert.equal(digest(source),get(d,'summary').hash)
  const books=[33,34,35,36].map(book)
  const plan={revision,refresh,books:books.map(o=>[o.key,o.summary.hash]),intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'replan',key),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const targets=new Map(source.train.filter(t=>t.changed?.hunt).map(t=>[t.i+'/'+t.seat,t.changed.hunt]))
    const cases=books.flatMap(o=>o.db.rows.flatMap((t,j)=>{
      const expected=targets.get(t.i+'/'+t.seat)
      return expected?[{t,expected,early:o.rows[j].results.hunt}]:[]
    }))
    assert.equal(cases.length,targets.size)
    const jobs=cases.flatMap(({t,expected})=>arms.map(arm=>({t,expected,key,dir,verify,arm})))
    console.log(JSON.stringify({key,n:cases.length,jobs:jobs.length}))
    const games=await batch(url,tag,jobs,null,3)
    const rows=cases.map(({t,early},j)=>{
      const {i,seat,terrain,players,index}=t
      const results={base:t.source,early},trials={},wins=[]
      for(const [k,arm] of arms.entries()){
        const {result,win,...info}=games[2*j+k]
        assert.equal(info.arm,arm)
        results[arm]=result
        trials[arm]=info
        if(win)wins.push(win)
      }
      assert.ok(trials.pass.change===-1||trials.pass.change>=trials.respond.offset)
      return {i,seat,terrain,players,index,results,trials,wins}
    })
    const names=['base','early','respond','pass']
    const bySeat=new Map(rows.map(t=>[t.i+'/'+t.seat,t]))
    const panel=books.flatMap(o=>o.rows.map(t=>{
      const actual=bySeat.get(t.i+'/'+t.seat)
      if(actual)return actual
      const {base,hunt:early}=t.results
      return {i:t.i,players:t.players,seat:t.seat,results:{base,early,respond:base,pass:base}}
    }))
    const active=Object.fromEntries(names.map(k=>[k,rows.filter(t=>t.results[k].win).length]))
    const summary={key,hash:digest(rows),repairs:games.reduce((a,b)=>a+b.repairs,0),
      n:rows.length,active,play:report(panel,names)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,repairs:summary.repairs,active,arms:summary.play.all.arms}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
