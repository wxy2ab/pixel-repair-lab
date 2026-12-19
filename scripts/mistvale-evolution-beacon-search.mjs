// Post-game search. A row contains the old terminal, and only decisions
// that were available on its trace. The simulator replies one arm at a time.
import assert from 'node:assert/strict'
import {treeRule} from './mistvale-evolution-council-fit.mjs'
import {act,estimate} from './mistvale-evolution-beacon-policy.mjs'

export const modes=['short','contact','rate','learned','joint','adaptive']
export const arms=['safer','muster','march','group']
export function start(r,deployment,early,late){
  const options=arms.filter(k=>k==='safer'?early:k==='muster'?deployment:late)
  if(!options.length)return null
  const {i,seat,players,rule}=r
  const base=r.results.staged
  const {hash,win,actions,rounds,losses,timeout}=base
  return {id:i+'/'+seat,players,eliminate:+(rule==='eliminate'),options,
    base:{hash,win,actions,rounds,losses,timeout},deploy:deployment?.x??null,
    early:early?.x??null,late:late?.offer.x??null,
    turns:{safer:early?.round??0,muster:deployment?.round??0,march:late?.offer.round??0,group:late?.offer.round??0}}
}
export function better(a,b){
  return b.win&&(!a.win||b.rounds<a.rounds||b.rounds===a.rounds&&b.losses<a.losses)
}
export function vector(s,k,failed=null){
  const b=s.base,t=s.turns[k]
  const x={players:s.players,eliminate:s.eliminate,n:s.options.length,turn:t,after:b.rounds-t,
    orders:b.actions,density:b.actions/Math.max(1,b.rounds),losses:b.losses,
    length:b.rounds,timeout:+b.timeout,win:+b.win,safer:+(k==='safer'),muster:+(k==='muster'),
    rear:+(k==='march'||k==='group'),spread:+(k==='group'),
    changed:failed?+(failed.result.hash!==b.hash):0,retry:+!!failed,
    samePlan:+!!(failed&&['march','group'].includes(failed.arm)&&['march','group'].includes(k)),
    delta:failed?failed.result.rounds-b.rounds:0,damage:failed?failed.result.losses-b.losses:0,
    priorTimeout:failed?+failed.result.timeout:0}
  const project=(src,prefix,names)=>{
    for(const name of names.split(' '))x[prefix+name]=src?.[name]??0
  }
  project(s.early,'e','risk score close forward kill archer line baseHold loss riskDelta harmDelta')
  project(s.deploy,'d','press margin guard back balance pair gain guardLoss cover advance offset archer delta range deltaFront isolation')
  project(s.late,'l','flank delay balance away guard near movers uncovered left foes')
  assert.ok(Object.values(x).every(Number.isFinite))
  return x
}
export function train(rows){
  const data=[],counts={}
  for(const {request:s,results,key} of rows){
    if(!s)continue
    for(const k of s.options){
      const b=results[k],w=+better(s.base,b),cost=b.actions/(b.actions+1500)
      const group=k+'/'+s.players+'/'+(+s.base.win)
      const t=counts[group]??={n:0,w:0,time:0}
      t.n++;t.w+=w;t.time+=b.actions
      const offer=failed=>data.push({x:vector(s,k,failed),key,cost,w})
      offer(null)
      // At most one failed sibling for each training example. In the
      // live optimizer only an already paid-for failure can be queried.
      const other=s.options.find(a=>a!==k&&!better(s.base,results[a]))
      if(other)offer({arm:other,result:results[other]})
    }
  }
  const fit=(k,seed)=>treeRule(data.map(t=>({key:t.key,x:t.x,y:t[k]})),{min:8,seed})||0
  return {counts,samples:data.length,success:fit('w',7526),time:fit('cost',427)}
}
export function priority(s,k,prior,model,mode){
  if(mode==='short'||mode==='contact')return 1/s.base.actions
  const {planner,rule}=model
  const t=planner.counts[k+'/'+s.players+'/'+(+s.base.win)]??{w:0,time:0,n:0}
  const priorRate=(t.w+1)/(t.time+8000)
  if(mode==='rate')return priorRate
  const x=vector(s,k,prior)
  const p=estimate(planner.success,x),time=estimate(planner.time,x)
  const predicted=1500*time/Math.max(.005,1-time)
  const cost=Math.max(120,.65*predicted+.35*s.base.actions)
  const expected=.8*(p+.025)/cost+.2*priorRate
  if(mode==='learned')return expected
  assert.equal(mode,'joint')
  const support=k==='muster'&&act(rule,s.deploy)?1.25:1
  const duplicate=x.samePlan ? .65 : 1
  return expected*support*duplicate
}
export function analyze(base,result){
  return {won:result.win&&!base.win,turns:base.win?base.rounds-result.rounds:0,
    losses:base.win?base.losses-result.losses:0}
}
export async function run(starts,model,mode,budget,execute,refine=false){
  assert.ok(modes.includes(mode)&&Number.isSafeInteger(budget)&&budget>0)
  const chosen=mode==='adaptive'?model.chosen[refine?'refine':'rescue']:mode
  assert.ok(modes.includes(chosen)&&chosen!=='adaptive')
  const ids=new Set(),pool=[],log=[],best=new Map()
  let used=0
  for(const s of starts){
    assert.ok(!ids.has(s.id)&&new Set(s.options).size===s.options.length)
    ids.add(s.id)
    if(s.base.win!==refine)continue
    for(const arm of s.options){
      assert.ok(arms.includes(arm))
      if(chosen==='contact'&&arm!=='safer')continue
      pool.push({s,arm,weight:priority(s,arm,null,model,chosen),retry:false})
    }
  }
  while(pool.length&&used<budget){
    pool.sort((a,b)=>b.weight-a.weight||a.s.base.actions-b.s.base.actions)
    const {s,arm,weight,retry}=pool.shift(),{id}=s,left=budget-used
    const {actions,result}=await execute({id,arm},left)
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&actions<=left)
    used+=actions
    if(!result){
      assert.equal(used,budget)
      log.push({id,arm,weight,retry,used,actions,finished:false})
      break
    }
    assert.ok(result.actions===actions&&typeof result.win==='boolean'&&Number.isSafeInteger(result.rounds)&&
      Number.isSafeInteger(result.losses)&&typeof result.hash==='string'&&typeof result.timeout==='boolean')
    const prev=best.get(id)?.result??s.base
    const improved=better(prev,result)
    if(improved)best.set(id,{id,arm,base:s.base,result})
    log.push({id,arm,weight,retry,used,actions,finished:true,improved,result})
    for(let j=pool.length-1;j>=0;j--){
      const o=pool[j]
      if(o.s.id!==id)continue
      if(improved&&!refine){pool.splice(j,1);continue}
      o.retry=true
      if(!better(s.base,result))o.weight=priority(s,o.arm,{arm,result},model,chosen)
    }
  }
  const winners=[...best.values()]
  const reward=winners.map(t=>analyze(t.base,t.result))
  return {mode,chosen,budget,used,refine,wins:reward.filter(t=>t.won).length,improved:winners.length,
    saved:reward.reduce((n,t)=>n+t.turns,0),lossesSaved:reward.reduce((n,t)=>n+t.losses,0),
    completed:log.filter(t=>t.finished).length,retries:log.filter(t=>t.finished&&t.retry).length,log,winners}
}
export function select(history,refine){
  const names=['short','learned','joint','rate','contact']
  const scores=names.map(mode=>{
    const seen=history.slice(-3).flatMap(s=>s.scores.filter(t=>t.refine===refine&&t.mode===mode&&t.budget===25000))
    const value=seen.reduce((n,t)=>n+t.improved+(refine ? .01*t.saved : 0),0)
    return {mode,value}
  })
  return scores.sort((a,b)=>b.value-a.value)[0].mode
}
export function replay(rows){
  const table=new Map(rows.filter(t=>t.request).map(t=>[t.request.id,t.results]))
  return ({id,arm},left)=>{
    const result=table.get(id)[arm]
    if(result.actions>left)return {actions:left,result:null}
    return {actions:result.actions,result}
  }
}
export async function compare(rows,model){
  const starts=rows.map(t=>t.request).filter(Boolean),out=[]
  for(const refine of [false,true]){
    for(const budget of [10000,25000,50000])for(const mode of modes){
      out.push(await run(starts,model,mode,budget,replay(rows),refine))
    }
  }
  return out
}
