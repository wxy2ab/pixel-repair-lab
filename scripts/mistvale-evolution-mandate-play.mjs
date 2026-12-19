// Generate an actual game first. The retrospective projection below can
// then check all its choices without giving the live driver the outcome.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {tender} from './mistvale-evolution-mandate.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {windows} from './mistvale-evolution-entry-review.mjs'
import {timeline} from './mistvale-evolution-mandate-data.mjs'
import {controller,chooseLive,sequence} from './mistvale-evolution-mandate-policy.mjs'
import {chooseRetry} from './mistvale-evolution-mandate-learn.mjs'
import {fixedRetry} from './mistvale-evolution-mandate-league.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'

export function purchase(M,{base,proof}){
  const {seat,config}=proof.row
  const g=open(config),seen=new Set()
  try{
    g.s.rng>>>=0
    for(const [offset,[k,r,action]] of base.trace.entries()){
      if(r>16)break
      assert.equal(k,g.side)
      if(!seen.has(k)){
        const view=g.view()
        view.config.seed=0
        M.wildUnits(view)
        seen.add(k)
      }
      if(k===seat&&r>=3&&['recruit','hireHero'].includes(action.kind)){
        const view=g.view()
        view.config.seed=0
        const bid=tender(M,view,action)
        if(bid)return {...bid,round:r,offset,action:bid.after.action}
      }
      g.act(action)
    }
  }finally{g.dispose()}
}
export function originalOffers(M,job,{model,brain}){
  const {base,proof}=job
  const {first,second,outcome}=windows(M,job,model,brain)
  const bid=purchase(M,job)
  const menu=base.menus.find(t=>t.choice)
  const events=timeline({seat:proof.row.seat,trace:base.trace,menu,first,bid})
  return {events,later:second?.round??null,games:[outcome]}
}
export function runLive(M,proof,policy,{model,brain},decide){
  const select=shared(policy),votes=[]
  const data=match(M,proof,ctx=>controller(M,ctx,model,brain,select,(event,seen)=>{
    const arm=decide(event,seen)
    votes.push({event,arm})
    return arm
  }))
  return {data,votes,pick:votes.at(-1)?.arm??0}
}
export function assertVotes(row,votes){
  const expected=row.events.slice(0,votes.length).map(({arms,x})=>({arms,x}))
  assert.deepEqual(votes.map(v=>v.event),expected)
  assert.ok(votes.slice(0,-1).every(t=>!t.arm))
  if(!votes.at(-1)?.arm)assert.equal(votes.length,row.events.length)
}
export function testGame(M,job,weights){
  const {proof,policy,base,original}=job,{gate,search,old}=weights
  const trial=runLive(M,proof,policy,weights,(e,p)=>chooseLive(gate,e,p))
  const row=originalOffers(M,job,weights)
  assertVotes(row,trial.votes)
  const live=sequence(gate,row.events)
  assert.equal(trial.pick,live)
  const entry=row.events.find(t=>t.arms[0]===1)
  const previous=entry?entryChoice(entry.x,old):0
  const fixed=fixedRetry(row),retry=chooseRetry(row,search)
  assert.equal(Boolean(fixed),Boolean(retry))
  const picks={previous,live,fixed,retry}
  const known={0:base,3:original},played={}
  if(known[live]){
    assert.equal(known[live].hash,trial.data.hash)
    assert.deepEqual(known[live].result,trial.data.result)
  }
  played[live]=trial.data
  // Reuse a finish only if it is the exact same continuation of the
  // same observation. A baseline winner gets no further search charge.
  for(const arm of new Set([previous,fixed,retry])){
    if(known[arm]||played[arm])continue
    const alt=runLive(M,proof,policy,weights,e=>e.arms.includes(arm)?arm:0)
    assertVotes(row,alt.votes)
    assert.equal(alt.pick,arm)
    played[arm]=alt.data
  }
  return {votes:trial.votes,events:row.events,later:row.later,picks,played}
}
export function inspect(job,data,weights){
  const {seat,i,terrain,config}=job.proof.row
  const {picks,events,later,played,votes}=data
  const row={events,later,games:[terminal(job.base,seat)]}
  assertVotes(row,votes)
  assert.deepEqual(votes.map((t,j)=>t.arm),votes.map((t,j)=>
    chooseLive(weights.gate,t.event,votes.slice(0,j).map(t=>t.event.arms[0]))))
  assert.equal(picks.live,sequence(weights.gate,events))
  const t=events.find(t=>t.arms[0]===1)
  assert.equal(picks.previous,t?entryChoice(t.x,weights.old):0)
  assert.equal(picks.fixed,fixedRetry(row))
  assert.equal(picks.retry,chooseRetry(row,weights.search))
  assert.equal(Boolean(picks.fixed),Boolean(picks.retry))
  assert.ok(played[picks.live])
  const arms={0:row.games[0],3:terminal(job.original,seat)}
  for(const [id,g] of Object.entries(played)){
    assert.equal(g.combat,job.base.combat)
    assert.equal(g.terrain,terrain)
    const result=terminal(g,seat)
    if(arms[id])assert.deepEqual(result,arms[id])
    const a=Number(id)
    const first=events.find(t=>t.arms.includes(a))
    if(a){
      assert.ok(first)
      assert.equal(digest(g.trace.slice(0,first.offset)),digest(job.base.trace.slice(0,first.offset)))
      if(a===2&&later==null)assert.deepEqual(result,arms[0])
      if(a!==3&&g.events.length)assert.deepEqual(g.events[0].x&&a===4?g.events[0].x:
        g.events[0].decided?.input,first.x)
    }
    arms[id]=result
  }
  const results={base:arms[3],shared:arms[0],entry:arms[picks.previous],live:arms[picks.live],
    fixed:preferred(arms[0],arms[picks.fixed]),retry:preferred(arms[0],arms[picks.retry])}
  return {i,seat,terrain,players:config.races.length,picks,results}
}
