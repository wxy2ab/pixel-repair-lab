// Learn the second attempt's marginal value *after* paying for a
// failed first attempt. Pair scores never receive a current rollout.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {family,opening,orders,situation,improves,search} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {fit,playback,full,deadline} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {pick,purse} from './mistvale-evolution-inlet-shoal-player.mjs'
import {deploy} from './mistvale-evolution-inlet-shoal-release.mjs'
const dot=(v,w)=>w.reduce((s,x,j)=>s+x*v[j],0)
export function pairs(arms){
  return arms.flatMap(a=>arms.filter(b=>b!==a).map(b=>[a,b]))
}
export function label(b,u,v){
  const cap=2*b.actions
  if(u.actions<=cap&&improves(b,u))return 1
  return +(u.actions+v.actions<=cap&&improves(b,v))
}
function trainJoint(arms,rows,won){
  const ab=pairs(arms)
  const samples=rows.filter(t=>t.results.base.win===won).map(t=>({
    v:situation(t.c,t.results.base),w:3/t.c.n,y:ab.map(([a,b])=>label(t.results.base,t.results[a],t.results[b]))
  }))
  return ridge(samples,225,t=>t.y)
}
export function rank(group,c,b,style,player){
  const plain=orders(group,c,b)
  if(style==='single')return plain
  const candidates=pairs(group.arms),v=situation(c,b)
  const preds=group.joint[+b.win],plan=new Map(plain.map(t=>[t.k,t]))
  const utility=(a,k,j)=>{
    const x=plan.get(a),y=plan.get(k),rate=dot(v,preds[j])
    const excess=Math.max(0,x.cost+y.cost-2)
    const first=x.p/(.2+x.cost)
    const bonus=style==='guided'&&a===player ? .055 : 0
    return rate+.08*first-.03*excess+bonus
  }
  let best=-Infinity,order
  for(const [j,[a,k]] of candidates.entries()){
    const score=utility(a,k,j)
    if(score>best){best=score;order=[a,k]}
  }
  assert.ok(order)
  return [...order.map(k=>plan.get(k)),...plain.filter(x=>!order.includes(x.k))]
}
// Each new student example uses a teacher chosen before the example.
// Teach the correction to a losing deployment, penalizing actions
// which threw away an existing victory. The reference fallback is a
// legitimate target and can be chosen even with no new search hit.
export function lesson(t,arm,hit){
  const b=t.results.base,y=t.results[arm]
  if(hit)assert.ok(improves(b,t.results[hit]))
  if(y.win||!b.win&&!hit)return null
  return {from:arm,to:b.win?'base':hit}
}
export function distill(arms,rows){
  const samples=rows.map(t=>({v:opening(t.c,'local'),w:3/t.c.n,
    y:arms.map(a=>+(t.lesson?.to===a)-Number(t.lesson?.from===a))}))
  return ridge(samples,145,t=>t.y)
}
export function student(group,c,prior){
  const v=opening(c,'local'),arms=['base',...group.arms]
  let best=prior,top=-Infinity
  for(const [j,a] of arms.entries()){
    const reward=dot(v,group.student[j])+(a===prior ? .055 : 0)
    if(reward>top){best=a;top=reward}
  }
  return best
}
export function train(history,cal,liveRule){
  const model=fit(history)
  const {weights,tuning}=deploy(model,liveRule,history,cal)
  for(const [name,rows] of Map.groupBy(history,t=>family(t.c))){
    const g=model.groups[name]
    g.joint=[false,true].map(won=>trainJoint(g.arms,rows,won))
    g.student=distill(['base',...g.arms],rows)
  }
  return {model,weights,threshold:tuning.chosen}
}
export function exercise(trained,t,frozen,rule){
  const {model,weights}=trained,{c,results,paths}=t,b=results.base,g=model.groups[family(c)]
  const routes={base:'base',purse:purse(frozen,c),frozen:pick(frozen,c),current:pick(weights,c)}
  routes.student=student(g,c,routes.current)
  const calls={}
  for(const style of ['single','joint','guided']){
    const order=rank(g,c,b,style,routes.student)
    const run=r=>search(model,c,b,paths.base,r,playback(t),order)
    if(style==='single'){
      calls.full=run(full)
      calls.deadline=run(deadline)
    }
    if(style==='joint')calls.paired=run(full)
    calls[style]=run(rule)
  }
  const {i,seat,terrain,group}=t
  return {i,seat,terrain,group,c,results,routes,calls}
}
// Use all preceding sealed blocks. Recent outcomes get twice the
// weight. Never judge a strategy from a single batch.
export function choose(past){
  const rows=past.flatMap((r,j)=>j<past.length-3?r:r.concat(r))
  const book={}
  for(const [name,rs] of Map.groupBy(rows,t=>family(t.c))){
    const actors=['frozen','current','student','purse','base'].map(k=>{
      let wins=0,late=0,lost=0
      for(const t of rs){
        const y=t.results[t.routes[k]]
        wins+=+y.win;late+=+y.timeout;lost+=+(t.results.base.win&&!y.win)
      }
      return {k,wins,late,lost,score:wins-.55*late-.12*lost}
    })
    const paths=[false,true].map(won=>{
      const options=['single','guided','joint','paired','deadline','full'].map(k=>{
        let hits=0,spent=0
        for(const t of rs){
          if(t.results.base.win!==won)continue
          hits+=+!!t.calls[k].hit;spent+=t.calls[k].spent/t.results.base.actions
        }
        return {k,hits,spent}
      })
      return options.sort((a,b)=>b.hits-a.hits||a.spent-b.spent)
    })
    book[name]={actors:actors.sort((a,b)=>b.score-a.score),paths}
  }
  return {book,ready:past.length>=3}
}
export function resolve(choice,t){
  const {book,ready}=choice,entry=book[family(t.c)],b=t.results.base
  const actor=ready?entry.actors[0].k:'frozen'
  const path=ready?entry.paths[+b.win][0].k:'guided'
  const routes={...t.routes,auto:t.routes[actor]},calls={...t.calls,auto:t.calls[path]}
  return {...t,routes,calls,actor,path,lesson:lesson(t,routes.auto,calls.auto.hit)}
}
