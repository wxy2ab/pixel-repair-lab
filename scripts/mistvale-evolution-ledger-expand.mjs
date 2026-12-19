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
const revision=version([url.href,...['ledger-roster','ledger-team','ledger-union','ledger-archive','ledger-games',
  'truce-play','council-games','rendezvous-play','beacon-orders','pivot-source','pivot-learn','pivot-elite',
  'crossfire-index','sentry-atlas','known-forts','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-expand/'+revision
const prior='6029dc771d45425f03432c2f5c97a3b15ab7adc8f6859d85ef98df3c39e49439'
const dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0)
export function features(t,o){
  const {count,guards,ranged,healers}=t.trials.gap.menu.own
  const u=o.unit
  const front=o.role==='armor'||o.role==='line'
  const x=[1,t.players-3,(t.point.round-7)/5,(count-8)/6,(ranged-guards)/8,
    +!healers,+front,+(o.action.kind==='hireHero'),+(o.action.kind!==t.point.action.kind),
    (u.hp-30)/16,(u.reach-2)/2,u.heal/5,(u.mp-6)/3,(u.damage-22)/9,+u.fly,
    (o.cost.gold-14)/10,+(front&&guards*3<count),+(u.reach>=2&&ranged*2<count),
    +(!healers&&u.heal>0)]
  if(!x.every(Number.isFinite))throw Error('Bad roster feature')
  return x.map(v=>Math.min(1,Math.max(-1,v)))
}
export function choose(t,tried,model){
  const candidates=t.trials.gap.menu.options
  const counts={}
  for(const j of tried){
    const q=candidates[j]
    const k=q.role+'/'+q.action.kind
    counts[k]=(counts[k]??0)+1
  }
  let pick=null
  for(const [j,o] of candidates.entries()){
    if(tried.has(j))continue
    const x=features(t,o),head=model.success
    const mean=.1+(head?dot(head.w,x):0)
    const spread=head?Math.sqrt(Math.max(0,dot(x,head.P.map(p=>dot(p,x))))):1
    const visits=counts[o.role+'/'+o.action.kind]??0
    const predictedCost=head?Math.exp(dot(model.cost.w,x)):1
    const score=(Math.max(.01,mean)+.11*spread+.003*o.score)/
      (Math.pow(1+visits,.5)*Math.pow(predictedCost,.15))
    if(!pick||score>pick.score)pick={j,order:o.action,score,mean,spread,visits}
  }
  return pick
}
function fit(model,t,j,score){
  const x=features(t,t.trials.gap.menu.options[j])
  observe(model,'success',x,+score.win-.1)
  observe(model,'cost',x,Math.log(score.actions/1500))
}
// The search may choose another index after a loss. The actual order is
// still resolved against the menu of the live board, at the original cut.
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
export async function expand(limit=4,verify=false,threads=3){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=60)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const source=join(home,'archive',prior),old=get(source,'summary'),db=union()
  let rows=get(source,'rows')
  assert.equal(prior,digest(get(source,'plan')))
  assert.equal(old.hash,digest(rows))
  const books=[rosterBook(33,40),rosterBook(41,42)]
  const menu=index(books.flatMap(t=>t.rows)),tries=new Map(),model={}
  for(const [k,t] of menu)if(t.trials.gap?.menu.options.length){
    fit(model,t,0,t.results.gap)
    tries.set(k,new Set([0]))
  }
  const plan={revision,prior,hash:old.hash,books:books.map(t=>[t.key,t.summary.hash]),
    engine:environment(),policy:frozen().seal.key,seed:digest(model)}
  const key=digest(plan),dir=join(home,'expand',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    let stale=0,parent=old.hash
    for(let n=1;n<=limit;n++){
      const arm='expand-'+n,stage=join(dir,'through-'+n),tasks=[]
      for(const r of rows){
        const k=id(r)
        if(r.wins.length||!tries.has(k))continue
        const t=menu.get(k),pick=choose(t,tries.get(k),model)
        if(!pick)continue
        tasks.push({t:db.tasks.get(k),point:t.point,menu:t.trials.gap.menu,pick,dir,arm,key,verify})
      }
      if(!tasks.length)break
      const before=digest(model)
      const batchPlan={key,n,before,parent,picks:tasks.map(t=>[id(t.t),t.pick])}
      write(stage,'plan',batchPlan,verify)
      console.log(JSON.stringify({key,n,tasks:tasks.length}))
      const trials=await batch(url,tag,tasks,null,threads)
      assert.deepEqual(trials.map(t=>[id(t),t.trials[arm].pick]),batchPlan.picks)
      const {merged,added}=add(rows,trials)
      for(const t of trials){
        const k=id(t),j=t.trials[arm].pick.j
        assert.ok(!tries.get(k).has(j))
        tries.get(k).add(j)
        fit(model,menu.get(k),j,t.results[arm])
      }
      rows=merged
      stale=added.length?0:stale+1
      const pending=rows.filter(t=>!t.wins.length).map(t=>{
        const k=id(t),q=menu.get(k)
        return {id:k,attempts:t.attempts,remaining:(q?.trials.gap?.menu.options??[]).filter((_,j)=>!tries.get(k).has(j)).map(o=>o.action)}
      })
      const summary={key,n,stale,added,all:totals(rows),hash:digest(rows),events:digest(trials),
        before,model:digest(model),pending:digest(pending),repairs:trials.reduce((s,t)=>s+t.trials[arm].repairs,0)}
      for(const [k,v] of Object.entries({trials,rows,pending,model,summary}))write(stage,k,v,verify)
      parent=digest(summary)
      console.log(JSON.stringify({n,added,all:summary.all,repairs:summary.repairs}))
      if(stale>=2)break
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main)await expand(Number(process.argv[2]||4),process.argv.includes('--verify'),Number(process.env.LEDGER_WORKERS||3))
