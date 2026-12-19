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
import {home} from './mistvale-evolution-ledger-games.mjs'
import {rosterBook} from './mistvale-evolution-ledger-roster.mjs'
import {union,index,id} from './mistvale-evolution-ledger-union.mjs'
import {roster} from './mistvale-evolution-ledger-team.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {observe} from './mistvale-evolution-pivot-learn.mjs'
const url=new URL(import.meta.url)
// Same first retry as the active search except for the choice of unit.
// Measure the static menu's runner-up, without selecting on terminal labels.
const revision=version([url.href,...['ledger-expand','ledger-roster','ledger-team','ledger-union','ledger-play',
  'rendezvous-play','truce-play','council-games','sentry-atlas','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-reference/'+revision
function play(M,src,intent,at,pick,menu){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    let events=[]
    const base=truce(M,{...team,notify:e=>events.push(e)},intent,()=>'base')
    return checked(M,team,live=>{
      let driver=base(live),step=0,replan=false
      return {next(v=live){
        events=[]
        if(replan){driver=team.fallback(v);replan=false}
        const a=driver.next(v)
        if(v.round===at.round&&step++===at.step){
          assert.deepEqual(a,at.action)
          const current=roster(M,v,a,at.draft)
          assert.deepEqual(current,menu)
          const action=current.options[pick.j].action
          assert.deepEqual(action,pick.order)
          replan=true
          const e={round:v.round,action,stage:'expand'}
          team.notify(e);log.push(e)
          return action
        }
        for(const e of events)team.notify(e)
        return a
      }}
    },e=>repairs.push(e))
  })
  return {data,log,repairs}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,point,menu,pick,dir,arm,key,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,terrain,seat}=t
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const request=digest([key,t,arm,src.proof,src.env.config.policy,point,menu,pick])
    const replay=()=>play(M,src,intent,point,pick,menu)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      compress(file,{game,request,link:digest([request,game])})
    }
    const {request:q,game,link}=packed(file)
    assert.equal(request,q);assert.equal(link,digest([request,game]))
    const {data,log,repairs}=game
    assert.deepEqual([terrain,old.combat],[data.terrain,data.combat])
    assert.deepEqual(data.trace.slice(0,point.offset),old.trace.slice(0,point.offset))
    assert.equal(log.length,1)
    assert.deepEqual(data.trace[point.offset],[seat,point.round,pick.order])
    for(const e of data.events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    const result=terminal(data,seat),wins=[]
    if(result.win||repairs.length)assert.deepEqual(replay(),game)
    if(result.win)wins.push(evidence(t,src.proof,arm,file,link,data,result))
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:result},
      trials:{[arm]:{pick,link,repairs:repairs.length}},wins}
  })
}

if(isMainThread&&import.meta.main){
  const db=union(),source='1ae7b51da8481eafa9265547b1b1865cf151fe3a80d9a48085559314000f0553'
  const from=join(home,'expand',source,'through-1'),parent=get(from,'summary')
  const first=get(from,'trials'),verify=process.argv.includes('--verify')
  assert.equal(digest(first),parent.events)
  assert.equal(parent.key,source)
  const menu=index([rosterBook(33,40),rosterBook(41,42)].flatMap(t=>t.rows))
  const plan={revision,source,hash:parent.events,alternative:1,engine:environment(),intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'reference',key),arm='next'
  write(dir,'plan',plan,verify)
  const changed=first.filter(t=>t.trials['expand-1'].pick.j!==1)
  const tasks=changed.map(r=>{
    const item=menu.get(id(r)),options=item.trials.gap.menu
    return {t:db.tasks.get(id(r)),point:item.point,menu:options,pick:{j:1,order:options.options[1].action},
      dir,arm,key,verify}
  })
  const probes=await batch(url,tag,tasks,null,4),other=index(probes)
  const rows=first.map(t=>{
    const u=other.get(id(t))
    if(u)assert.deepEqual(u.results.base,t.results.base)
    return {i:t.i,seat:t.seat,index:t.index,players:t.players,reused:!u,
      static:u?.results.next??t.results['expand-1'],learned:t.results['expand-1']}
  })
  const stats=k=>({solved:rows.filter(t=>t[k].win).map(id),actions:rows.reduce((s,t)=>s+t[k].actions,0)})
  const summary={key,n:rows.length,changed:probes.length,hash:digest(rows),games:digest(probes),
    repairs:probes.reduce((s,t)=>s+t.trials.next.repairs,0),static:stats('static'),learned:stats('learned')}
  for(const [k,v] of Object.entries({rows,probes,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify(summary))
}
