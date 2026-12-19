// Full game commands are the offline currency. Never skip an expensive
// job by looking up its length first. Charge truncated work and award
// success only after the terminal command has been paid for.
import assert from 'node:assert/strict'
import {arms} from './mistvale-evolution-inlet-portfolio-policy.mjs'
import {choices} from './mistvale-evolution-inlet-portfolio-train.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

export const limit=2400
export function priority(q,second){
  // If the second attempt is attractive only after a rare miss, use
  // the observed joint probabilities and costs, not marginal win rate.
  const chance=Math.max(0,q.both-q.first)
  const extra=Math.max(1,q.commands-q.openingCost)
  if(second)return chance/extra
  return Math.max(q.first/Math.max(1,q.openingCost),q.both/Math.max(1,q.commands))
}
export function pair(y,mode){
  if(!y)return {a:'caravan',b:'foundry',first:0,both:0,commands:4800,openingCost:2400}
  const ranked=choices(y,mode==='allocate'?'efficient':mode)
  if(mode==='allocate')ranked.sort((a,b)=>priority(b,false)-priority(a,false)||b.score-a.score)
  return ranked[0]
}
// Run on the same fleet of already completed baselines. An outcome
// provider may be a simulator or a reader of earlier paired experiments.
export function spend(jobs,budget,ranked,play){
  assert.ok(Number.isSafeInteger(budget)&&budget>=0)
  const tasks=jobs.map((job,j)=>({j,job,second:false}))
  let left=budget,one=0,two=0,complete=0,truncated=0,attempted=0,timeouts=0,repeats=0
  const events=[]
  while(tasks.length&&left>0){
    if(ranked)tasks.sort((x,y)=>priority(y.job.plan,y.second)-priority(x.job.plan,x.second)||
      Number(x.second)-Number(y.second)||x.j-y.j)
    const {j,job,second,first}=tasks.shift()
    const {i,seat,base,plan}=job,k=second?plan.b:plan.a
    assert.ok(arms.includes(k)&&plan.a!==plan.b)
    const y=play(j,k)
    assert.ok(Number.isSafeInteger(y.actions)&&y.actions>0)
    const charge=Math.min(y.actions,left)
    left-=charge
    if(!second)attempted++
    if(charge<y.actions){
      truncated=charge
      events.push({i,seat,k,second,charge,cut:true})
      break
    }
    const hit=improves(base,y),same=y.hash===base.hash||y.hash===first?.hash
    repeats+=Number(same);timeouts+=Number(y.timeout)
    complete++
    if(hit){
      two++
      if(!second)one++
    }else if(!second)tasks.push({j,job,second:true,first:y})
    events.push({i,seat,k,second,hit,same,charge,hash:y.hash})
  }
  return {stats:{n:jobs.length,budget,spent:budget-left,attempted,complete,truncated,one,two,repeats,timeouts},events}
}
