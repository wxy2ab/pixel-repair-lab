// A live decision uses only public event features. The offline search
// also knows the completed parent, but must buy each alternative result.
import assert from 'node:assert/strict'
import {treeRule} from './mistvale-evolution-council-fit.mjs'
import {estimate} from './mistvale-evolution-beacon-policy.mjs'
import {better,vector,arms} from './mistvale-evolution-beacon-search.mjs'
import {verifyResult} from './mistvale-evolution-beacon-adapt.mjs'

const fresh=['joint','solo']
export const modes=['classic','short','rate','learned','combined']
export const decisions=['keep','joint','solo','learned','careful']
export function advise(model,x,rule){
  if(rule==='keep')return false
  if(rule==='joint')return 'joint'
  if(rule==='solo')return x.changed?'solo':false
  if(rule!=='learned'&&rule!=='careful')throw Error('Unknown decision rule')
  const together=estimate(model.joint,x)
  const alone=x.changed?estimate(model.solo,x):0
  if(Math.max(together,alone)<=(rule==='careful'?.05:0))return false
  return together>alone?'joint':'solo'
}
// Join only after verifying exact correspondence with the archived
// first public exchange. Keep results out of the request object.
export function joinRow(row,archive){
  const {i,index,players,rule,seat,terrain,decision,base}=row
  assert.equal(terrain,archive.key)
  const id=i+'/'+seat
  const r=archive.request
  if(r){
    assert.equal(r.id,id)
    for(const k of Object.keys(r.base))assert.equal(r.base[k],base[k])
  }
  const options=[...r?.options??[]]
  if(decision)options.push('joint')
  if(decision?.pick.x.changed)options.push('solo')
  const results={...archive.results,joint:row.joint,solo:row.solo}
  verifyResult(base)
  for(const k of [...arms,...fresh]){
    verifyResult(results[k])
    if(!options.includes(k))assert.deepEqual(results[k],base)
  }
  const turns={...r?.turns,solo:decision?.round??0,joint:decision?.round??0}
  const request={...(r??{}),base,id,players,eliminate:+(rule==='eliminate'),options,turns,x:decision?.pick.x??null}
  return {request,results,terrain,index}
}
export function features(s,arm,previous=null){
  const x=vector(s,arm,previous)
  const contact=fresh.includes(arm)
  return {...x,pair:+(arm==='joint'),solo:+(arm==='solo'),
    similar:+!!(previous&&contact&&fresh.includes(previous.arm)),
    ...Object.fromEntries(['cover','safer','shield','changed','pressure','shift','attack','gain','loss','distance','hp']
      .map(k=>['joint_'+k,contact?s.x[k]:0]))}
}
const cell=(s,k)=>k+'/'+s.players+'/'+Number(s.base.win)
export function fit(rows){
  const cases=[],effects={joint:[],solo:[]},counts={}
  for(const {request:s,results,terrain:key} of rows){
    for(const k of s.options){
      const b=results[k],reward=Number(better(s.base,b))
      if(fresh.includes(k)){
        const y=Number(b.win)-Number(s.base.win)
        effects[k].push({key,x:s.x,y})
      }
      const prior=counts[cell(s,k)]??={n:0,won:0,spent:0}
      prior.n++;prior.won+=reward;prior.spent+=b.actions
      const example=previous=>cases.push({key,x:features(s,k,previous),reward,cost:b.actions/(b.actions+1500)})
      example(null)
      const sibling=s.options.find(a=>a!==k&&!better(s.base,results[a]))
      if(sibling)example({arm:sibling,result:results[sibling]})
    }
  }
  const learner=(data,seed)=>treeRule(data,{min:8,seed})||0
  const policy={joint:learner(effects.joint,29176),solo:learner(effects.solo,5962)}
  const head=(k,seed)=>learner(cases.map(t=>({x:t.x,key:t.key,y:t[k]})),seed)
  const planner={counts,success:head('reward',16283),cost:head('cost',349)}
  return {policy,planner,trained:rows.length,events:effects.joint.length,samples:cases.length}
}
export function priority(s,k,model,mode,previous){
  if(mode==='short')return 1/s.base.actions
  const {planner,policy}=model
  const value=planner.counts[cell(s,k)]??{spent:0,won:0}
  const rate=(value.won+1)/(8000+value.spent)
  if(mode==='rate')return rate
  const x=features(s,k,previous)
  const p=estimate(planner.success,x),t=estimate(planner.cost,x)
  const cost=.65*1500*t/Math.max(.005,1-t)+.35*s.base.actions
  const weight=.75*(p+.025)/Math.max(120,cost)+.25*rate
  const selected=mode==='combined'&&s.x&&advise(policy,s.x,'learned')===k
  return weight*(selected?1.25:1)*((x.samePlan||x.similar) ? .70 : 1)
}
export async function optimize(starts,model,mode,budget,refine,execute){
  assert.ok(modes.includes(mode)&&Number.isSafeInteger(budget)&&budget>0)
  const pool=[],log=[],seen=new Set(),best=new Map()
  for(const s of starts){
    if(s.base.win!==refine)continue
    assert.ok(!seen.has(s.id)&&new Set(s.options).size===s.options.length)
    seen.add(s.id)
    const filtered=mode==='classic'?{...s,options:s.options.filter(k=>!fresh.includes(k))}:s
    for(const arm of filtered.options){
      assert.ok(arms.includes(arm)||fresh.includes(arm))
      pool.push({s:filtered,arm,retry:false,score:priority(filtered,arm,model,mode,null)})
    }
  }
  let spent=0
  while(pool.length&&spent<budget){
    pool.sort((a,b)=>b.score-a.score||a.s.base.actions-b.s.base.actions)
    const {s,arm,retry,score}=pool.shift(),{id}=s
    const {actions,result}=await execute(id,arm,budget-spent)
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&spent+actions<=budget)
    spent+=actions
    const entry={id,arm,retry,score,spent,actions}
    if(!result){
      assert.equal(spent,budget)
      log.push(entry)
      break
    }
    verifyResult(result)
    assert.equal(result.actions,actions)
    const prior=best.get(id)?.result??s.base
    const improved=better(prior,result)
    log.push({...entry,result,improved})
    if(improved)best.set(id,{id,arm,base:s.base,result})
    for(let j=pool.length-1;j>=0;j--){
      const item=pool[j]
      if(item.s.id!==id)continue
      if(improved&&!refine){pool.splice(j,1);continue}
      item.retry=true
      if(!better(s.base,result))item.score=priority(s,item.arm,model,mode,{arm,result})
    }
  }
  const winners=[...best.values()]
  return {mode,budget,refine,spent,completed:log.filter(x=>x.result).length,
    retries:log.filter(x=>x.result&&x.retry).length,improved:winners.length,
    pair:winners.filter(t=>t.arm==='joint').length,solo:winners.filter(t=>t.arm==='solo').length,
    saved:refine?winners.reduce((n,t)=>n+t.base.rounds-t.result.rounds,0):0,
    lossesSaved:refine?winners.reduce((n,t)=>n+t.base.losses-t.result.losses,0):0,log,winners}
}
export function prior(history){
  const rank=(candidates,value)=>candidates.map(name=>({name,score:history.slice(-3)
    .reduce((s,h)=>s+value(h,name),0)})).sort((a,b)=>b.score-a.score)
  const queue=refine=>rank(modes,(h,name)=>{
    const t=h.scores.find(t=>t.budget===25000&&t.refine===refine&&t.mode===name)
    return t.improved+.01*t.saved
  })
  return {live:rank(decisions,(h,k)=>h.live[k].gained-h.live[k].lost),
    refine:queue(true),rescue:queue(false)}
}
export function measure(rows,model,rule){
  const o={active:0,base:0,wins:0,gained:0,lost:0,timeout:0,changed:0}
  for(const {request:s,results} of rows){
    const k=s.x&&advise(model.policy,s.x,rule)
    const r=k?results[k]:s.base
    o.active+=Number(!!k)
    o.base+=Number(s.base.win);o.wins+=Number(r.win)
    o.gained+=Number(!s.base.win&&r.win);o.lost+=Number(s.base.win&&!r.win)
    o.timeout+=Number(r.timeout);o.changed+=Number(r.hash!==s.base.hash)
  }
  return o
}
export function potential(rows){
  const won=f=>rows.filter(t=>f(t)).length
  const prior=t=>t.request.base.win||arms.some(k=>t.results[k].win)
  const lift=(t,k)=>better(t.request.base,t.results[k])
  return {base:won(t=>t.request.base.win),earlier:won(prior),
    jointOnly:won(t=>!prior(t)&&t.results.joint.win&&!t.results.solo.win),
    soloOnly:won(t=>!prior(t)&&!t.results.joint.win&&t.results.solo.win),
    both:won(t=>!prior(t)&&t.results.joint.win&&t.results.solo.win),
    expanded:won(t=>prior(t)||t.results.solo.win||t.results.joint.win),
    extraRefined:won(t=>t.request.base.win&&!arms.some(k=>lift(t,k))&&fresh.some(k=>lift(t,k)))}
}
export async function score(rows,model,choice){
  const starts=rows.map(t=>t.request)
  const labels=new Map(rows.map(t=>[t.request.id,t.results]))
  const execute=(id,arm,left)=>{
    const result=labels.get(id)[arm]
    return result.actions<=left?{actions:result.actions,result}:{actions:left,result:null}
  }
  const runs=[],scores=[]
  for(const budget of [10000,25000,50000])for(const refine of [false,true]){
    const selected=choice[refine?'refine':'rescue'][0].name
    for(const mode of modes){
      const fitted=mode==='classic'?model.control:model.expanded
      const result=await optimize(starts,fitted,mode,budget,refine,execute)
      const {log,winners,...entry}=result
      scores.push({...entry,selected:mode===selected})
      runs.push(result)
    }
  }
  const live=Object.fromEntries(decisions.map(k=>[k,measure(rows,model.expanded,k)]))
  return {runs,scores,live,selected:live[choice.live[0].name],potential:potential(rows)}
}
export function train(rows){
  const original=rows.map(t=>({...t,request:{...t.request,x:null,
    options:t.request.options.filter(k=>!fresh.includes(k))}}))
  return {control:fit(original),expanded:fit(rows)}
}
