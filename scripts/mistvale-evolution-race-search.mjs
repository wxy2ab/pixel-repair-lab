// Allocate a single command budget across independent suspended branches.
// The scheduler sees no terminal, later observation or candidate duration
// until the runner returns it. Paused cursors retain the earlier work.
import assert from 'node:assert/strict'
import {predict,probes} from './mistvale-evolution-race-learn.mjs'

const modes={
  reference:{static:true},
  estimate:{static:true,root:'model'},
  protect:{from:3,root:'prior',insist:1.45},
  compare:{from:3,root:'model',insist:1.1},
  patient:{from:6,root:'model',insist:1.4},
  scout:{from:1,root:'blend',insist:.85}
}
export const alternatives=Object.keys(modes).filter(t=>t!=='reference')
const nextStop=(mode,age)=>mode.static?Infinity:probes.find(t=>t>age&&t>=mode.from)??Infinity
function score(q,mode,arm,item,left){
  const {point,prior,estimate:{p,cost}}=item
  // Smoothly reduce value when the predicted cost approaches the
  // remaining allowance. Never use the true end of an unfinished game.
  const chance=1/(1+Math.pow(cost/left,3))
  const relative=Math.max(.2,cost/q.original.actions)
  const lag=point?mode.insist:1
  const prob=point?p:mode.root==='prior'?prior:
    mode.root==='blend'?Math.sqrt(p*prior):p
  // Include the cost of the entire prefix even if no edit is reached.
  if(!point&&q.options[arm].offset>=left)return -1
  return prob*(.2+.8*chance)*lag/Math.sqrt(relative)
}

export function allocate(q,plan,model,name,budget,create){
  assert.ok(Object.hasOwn(modes,name)&&Number.isSafeInteger(budget)&&budget>0)
  const mode=modes[name],items=new Map(),log=[]
  assert.equal(plan.length,Object.keys(q.options).length)
  let left=budget,winner=null
  const order=plan.map(t=>t.arm)
  assert.deepEqual(order.slice().sort(),Object.keys(q.options).sort())
  for(const {arm,marginal} of plan){
    const estimate=name==='reference'?null:predict(model,q,arm)
    items.set(arm,{offset:0,point:null,prior:marginal,estimate,done:false})
  }
  try{
    while(left>0&&!winner){
      let arm,value=-Infinity
      for(const k of order){
        const item=items.get(k)
        if(item.done)continue
        if(name==='reference'){arm=k;break}
        const v=score(q,mode,k,item,left)
        if(v>value){value=v;arm=k}
      }
      if(!arm||name!=='reference'&&value<0)break
      const item=items.get(arm),offer=q.options[arm]
      const age=item.point?item.point.round-offer.round:0
      const until=offer.round+nextStop(mode,age)
      item.runner??=create(arm)
      const response=item.runner.advance(left,until)
      const {spent,offset,ended}=response
      assert.ok(Number.isSafeInteger(spent)&&spent>0&&spent<=left&&offset===item.offset+spent)
      assert.equal(typeof ended,'boolean')
      const entry={arm,before:item.offset,limit:left,spent,until:Number.isFinite(until)?until:null,
        estimate:item.estimate,ended}
      left-=spent
      item.offset=offset
      if(ended){
        assert.equal(typeof response.win,'boolean')
        entry.win=response.win
        entry.hash=response.hash
        item.done=true
        if(response.win)winner=arm
        item.runner.dispose()
        item.runner=null
      }else if(!left){
        assert.ok(!('win' in response)&&!response.point)
        entry.cut=true
      }else{
        assert.ok(!('win' in response)&&response.point?.offset===offset&&response.point.round>=until)
        item.point=response.point
        entry.turn=item.point.round
        entry.score=item.point.x.score
        item.estimate=predict(model,q,arm,item.point)
      }
      log.push(entry)
    }
  }finally{
    for(const t of items.values())t.runner?.dispose()
  }
  const switched=log.filter((t,i)=>!t.ended&&i+1<log.length&&t.arm!==log[i+1].arm).length
  return {winner,spent:budget-left,branches:new Set(log.map(t=>t.arm)).size,
    completed:log.filter(t=>t.ended).length,switched,log}
}

// The simulated adapter charges every order, including opponent orders.
// An exact budget boundary exposes a terminal but no unobserved next turn.
export function archive(trial){
  let offset=0,closed=false
  return {advance(limit,until){
    assert.ok(!closed)
    const prev=offset,last=offset+limit
    const next=trial.turns.find(p=>p.offset>prev&&p.offset<last&&p.round>=until)
    if(next){
      offset=next.offset
      return {offset,spent:offset-prev,ended:false,point:next}
    }
    if(trial.result.actions<=last){
      closed=true
      const {actions,hash,win}=trial.result
      return {offset:actions,spent:actions-prev,ended:true,win,hash}
    }
    offset=last
    return {offset,spent:limit,ended:false}
  },dispose(){closed=true}}
}

export function summary(rows,method){
  const sum=f=>rows.reduce((n,r)=>n+Number(f(r.methods[method],r.methods.reference,r)),0)
  return {wins:sum(t=>!!t.winner),gained:sum((t,b)=>t.winner&&!b.winner?1:0),
    lost:sum((t,b)=>!t.winner&&b.winner?1:0),spent:sum(t=>t.spent),
    branches:sum(t=>t.branches),completed:sum(t=>t.completed),switched:sum(t=>t.switched)}
}
export function choose(rows){
  // Selection uses already completed, whole, older rotations only.
  // Prefer an interruptible method for ties; retain the reference as
  // an explicit external control even when the experiments disappoint.
  const pool=['compare','protect','patient','scout','estimate']
  const tally=Object.fromEntries(pool.map(key=>[key,rows.reduce((s,r)=>{
    const v=r.methods[key]
    return s+(Number(!!v.winner)-.025*v.spent/r.budget)/r.players
  },0)]))
  const selected=pool.sort((a,b)=>tally[b]-tally[a])[0]
  return {selected,tally}
}
