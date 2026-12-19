// Live play learns whether the first alternative is worth taking. Search
// learns the gain from inserting a continuation into an existing queue.
// These targets differ: offline search already knows the original loss.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {path,readGames} from './mistvale-evolution-duel-games.mjs'
import {panels,replay} from './mistvale-evolution-duel-budget.mjs'
import {duelVector,estimate,chooseDuel} from './mistvale-evolution-duel-policy.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'

const code=version([import.meta.url,...['duel-policy','duel-budget','duel-portable']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(path('train').dir,'fit',code)
const settings={
  mixed:{lambda:50,threshold:.035,prior:.06,margin:0,replan:true},
  selective:{lambda:70,threshold:.055,prior:.1,margin:.015,replan:false},
  empirical:{lambda:18,threshold:.02,prior:0,margin:0,replan:true},
  change:{lambda:45,threshold:.02,prior:0,margin:0,replan:false}
}
const strategies=['insert','protect','adaptive','reserve']
const options=['matrix0','matrix1','reset0','reset1']
const liveNames=['keep','reset','matrix',...Object.keys(settings),'active']
const searchNames=['old','first','second','replan',...strategies,'active']
const utility=t=>Number(t.win)-.12*Number(t.timeout)
export function ridge(samples,lambda){
  assert.ok(samples.length&&lambda>0)
  const d=samples[0].x.length
  const xbar=new Float64Array(d),w=new Float64Array(d)
  let n=0,ybar=0
  for(const t of samples){
    assert.ok(t.x.length===d&&t.x[0]===1&&Number.isFinite(t.y)&&t.weight>0)
    n+=t.weight
    ybar+=t.y*t.weight
    for(let j=1;j<d;j++)xbar[j]+=t.x[j]*t.weight
  }
  ybar/=n
  for(let j=1;j<d;j++)xbar[j]/=n
  const residual=Float64Array.from(samples,t=>t.y-ybar)
  for(let pass=0;pass<25;pass++){
    let peak=0
    for(let j=1;j<d;j++){
      let h=lambda,g=-lambda*w[j]
      for(let i=0;i<samples.length;i++){
        const t=samples[i],a=t.x[j]-xbar[j]
        g+=t.weight*a*residual[i]
        h+=t.weight*a*a
      }
      const delta=g/h
      if(Math.abs(delta)<1e-10)continue
      w[j]+=delta
      peak=Math.max(peak,Math.abs(delta))
      for(let i=0;i<samples.length;i++)residual[i]-=delta*(samples[i].x[j]-xbar[j])
    }
    if(peak<1e-7)break
  }
  w[0]=ybar*n/(n+12)-w.reduce((s,c,j)=>s+c*xbar[j],0)
  assert.ok(w.every(Number.isFinite))
  return [...w].map(v=>Number(v.toFixed(10)))
}

export function searchVector(event,original,order){
  const v=duelVector(event),clip=(x,d)=>x/(Math.abs(x)+d)
  // Only the already finished control is available. Neither the future
  // length of the first queue entry nor its result enters this estimate.
  return [...v,clip(original.actions,1500),clip(original.losses,30),+original.timeout,
    clip(original.rounds-event.round,5),event.point.offset/original.actions,
    clip(order.length,8),+(order[0]==='hire'),+(order[1]==='hire'),
    +(order[0]==='growth'),+(order[1]==='growth')]
}
export function schedule(policy,event,original,order){
  if(!event)return null
  const {name,weights}=policy
  if(name==='first')return 'matrix0'
  if(name==='second')return 'matrix1'
  if(name==='replan')return 'reset1'
  if(name==='old')return null
  const x=searchVector(event,original,order)
  const arms=name==='insert'?['matrix0','matrix1']:
    name==='protect'?['matrix1','reset1']:options
  let best=null,value=name==='reserve'?.06:.01
  for(const arm of arms){
    const pred=estimate(weights[arm],x)
    if(pred>value){value=pred;best=arm}
  }
  return best
}

function tryArm(old,game,key,cap){
  if(!key)return replay(old,cap)
  const arm=key.slice(0,-1),index=Math.min(Number(key.slice(-1)),old.order.length)
  const {actions,win,hash}=game[arm]
  return replay(old,cap,[{index,arm:'duel/'+arm,actions,win,hash}])
}
export function examples(group,archived){
  const {b,receipt,rows}=readGames(group)
  const games=new Map(rows.map(t=>[t.id,t]))
  const priors=new Map(archived.map(t=>[t.i+'/'+t.seat,t]))
  const data=b.rows.map((t,j)=>{
    const {id,i,players,seat,terrain,original}=t
    const old=priors.get(i+'/'+seat),event=t.events[0],game=games.get(id)
    if(!original.win)assert.deepEqual(old.original,original)
    else assert.ok(!old)
    const x=event?duelVector(event):null
    if(game)assert.deepEqual([game.j,game.original,game.terrain],[j,original,terrain])
    if(event&&(group==='train'||old))assert.ok(game)
    const r={id,i,players,seat,terrain,original,old,event,game,x}
    if(old&&event)r.z=searchVector(event,original,old.order)
    return r
  })
  assert.equal(data.filter(t=>t.old).length,archived.length)
  return {data,key:digest([receipt,archived])}
}
function learn(rows){
  const offered=rows.filter(t=>t.event)
  const gates={}
  for(const [label,{lambda,...args}] of Object.entries(settings)){
    const fit=arm=>ridge(offered.map(t=>({x:t.x,y:utility(t.game[arm])-utility(t.original),
      weight:3/t.players})),lambda)
    gates[label]={version:6,...args,matrix:fit('matrix'),reset:fit('reset')}
  }
  const weights={}
  for(const arm of options){
    const samples=offered.filter(t=>t.old).map(t=>{
      const a=tryArm(t.old,t.game,null,2),b=tryArm(t.old,t.game,arm,2)
      const y=Number(!!b.winner)-Number(!!a.winner)+.02*(a.spent-b.spent)/(2*t.original.actions)
      return {x:t.z,y,weight:3/t.players}
    })
    weights[arm]=ridge(samples,55)
  }
  return {gates,weights}
}
function scoreGame(t,policy,active){
  const live={}
  for(const name of liveNames){
    const label=name==='active'?active:name
    const chosen=!t.event?'keep':settings[label]?chooseDuel(policy.gates[label],t.event).arm:label
    const {win,timeout,hash}=chosen==='keep'?t.original:t.game[chosen]
    live[name]={arm:chosen,win,timeout,hash}
  }
  return live
}
function search(t,weights,active,caps){
  if(!t.old)return null
  const methods={}
  for(const name of searchNames){
    const strategy=name==='active'?active:name
    const pick=schedule({name:strategy,weights},t.event,t.original,t.old.order)
    const results={}
    for(const n of caps)results[n]=tryArm(t.old,t.game,pick,n)
    methods[name]={pick,results}
  }
  return methods
}
export function details(rows,caps=[2]){
  const trials=rows.filter(t=>t.methods)
  const live={}
  if(rows[0].live)for(const name of liveNames){
    const counts={keep:0,matrix:0,reset:0}
    let wins=0,gained=0,lost=0,value=0,timeouts=0
    for(const {live,players} of rows){
      const t=live[name]
      counts[t.arm]++
      wins+=t.win;gained+=t.win&&!live.keep.win;lost+=!t.win&&live.keep.win
      timeouts+=t.timeout
      value+=(utility(t)-utility(live.keep))/players
    }
    live[name]={counts,wins,gained,lost,timeouts,value}
  }
  const budget={}
  for(const n of caps){
    const mode=budget[n]={}
    for(const name of searchNames){
      let wins=0,gained=0,lost=0,spent=0,completed=0,added=0,executed=0,cuts=0
      for(const {methods} of trials){
        const t=methods[name].results[n],b=methods.old.results[n]
        wins+=!!t.winner;gained+=!!t.winner&&!b.winner;lost+=!t.winner&&!!b.winner
        spent+=t.spent;completed+=t.completed;added+=!!methods[name].pick
        executed+=t.log.some(e=>e.arm.startsWith('duel/'))
        cuts+=t.log.at(-1)?.ended===false
      }
      mode[name]={wins,gained,lost,spent,completed,added,executed,cuts}
    }
  }
  return {count:rows.length,losses:trials.length,live,budget}
}
function select(history){
  if(!history.length)return {live:'mixed',search:'protect'}
  const {live,budget}=details(history),z=budget[2]
  const a=Object.keys(settings).sort((a,b)=>live[b].value-live[a].value)[0]
  const b=[...strategies].sort((a,b)=>z[b].wins-z[a].wins||z[a].spent-z[b].spent)[0]
  return {live:a,search:b}
}
export function train(archive,verify=false){
  const {data,key}=examples('train',archive)
  const plan={code,key,settings,strategies,warmup:12,step:9}
  write(dir,'plan',plan,verify)
  const history=[]
  let prev=digest(plan)
  for(let j=plan.warmup;j<=24;j++){
    const prefix=data.slice(0,j*9),next=data.slice(j*9,j*9+9)
    const learned=learn(prefix),active=select(history)
    const terrains=[...new Set(prefix.map(t=>t.terrain))]
    assert.equal(terrains.length,3*j)
    const state={prev,j,active,terrains,...learned}
    write(dir,'before-'+j,state,verify)
    if(j===24){
      const model={shared:core().shared,gate:learned.gates[active.live]}
      const strategy={weights:learned.weights,name:active.search}
      const summary={code,key,active,prev,terrains,checkpoint:digest(state),
        model:digest(model),strategy:digest(strategy),...details(history)}
      write(dir,'model',model,verify)
      write(dir,'strategy',strategy,verify)
      write(dir,'summary',summary,verify)
      console.log(JSON.stringify({dir,active,live:summary.live,search:summary.budget[2]}))
      return summary
    }
    const rows=next.map(t=>{
      assert.ok(!terrains.includes(t.terrain))
      return {id:t.id,i:t.i,seat:t.seat,players:t.players,terrain:t.terrain,
        live:scoreGame(t,learned,active.live),methods:search(t,learned.weights,active.search,[2])}
    })
    history.push(...rows)
    const block={before:digest(state),active,rows}
    write(dir,'through-'+j,block,verify)
    prev=digest(block)
  }
}
export function frozen(){
  const summary=read(join(dir,'summary.json')),model=read(join(dir,'model.json'))
  const strategy=read(join(dir,'strategy.json'))
  const checkpoint=read(join(dir,'before-24.json'))
  assert.equal(summary.code,code)
  assert.equal(summary.model,digest(model))
  assert.equal(summary.strategy,digest(strategy))
  assert.equal(summary.checkpoint,digest(checkpoint))
  assert.deepEqual(checkpoint.gates[summary.active.live],model.gate)
  assert.deepEqual({weights:checkpoint.weights,name:summary.active.search},strategy)
  assert.equal(summary.terrains.length,72)
  return {summary,model,strategy}
}
export function benchmark(archive,verify=false){
  const {summary,strategy}=frozen()
  const {data,key}=examples('test',archive)
  const caps=[1,2,3,4]
  const rows=data.filter(t=>t.old).map(t=>{
    assert.ok(!summary.terrains.includes(t.terrain))
    return {id:t.id,i:t.i,players:t.players,seat:t.seat,methods:search(t,strategy.weights,strategy.name,caps)}
  })
  const stats=details(rows,caps)
  const result={key,policy:summary.strategy,rows:digest(rows),...stats}
  write(dir,'search-rows',rows,verify)
  write(dir,'search',result,verify)
  console.log(JSON.stringify({key,losses:stats.losses,twice:stats.budget[2],
    curve:caps.map(k=>[k,stats.budget[k].old.wins,stats.budget[k].active.wins])}))
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},benchmark:{type:'boolean'}}})
  const data=panels()
  if(v.benchmark)benchmark(data.test,v.verify)
  else train(data.train,v.verify)
}
