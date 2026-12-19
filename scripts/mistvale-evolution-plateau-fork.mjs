// Preserve all three initial greedy attempts exactly. On a flat, losing
// prefix, spend the last attempt after a demonstrably different continuation.
// Only the already finished parent is consulted, never its untried siblings.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {session,propose} from './mistvale-evolution-kernel.mjs'
import {allowance} from './mistvale-evolution-budget.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {open} from './mistvale-v138-ffa.mjs'

export const stages=[21,23]
export const river=join(root,'training/mistvale/evolution/river')
export const revision=digest([simulation(),version([import.meta.url,'mistvale-evolution-kernel.mjs',
  'mistvale-v13-auto-planner.mjs','mistvale-v138-maps.mjs'])])
export const load=(stage,name)=>read(join(stagePath(river,stage),name+'.json'))
export const archive=(stage,i)=>packed(join(stagePath(river,stage),'search',i+'.json.gz'))
export const traceHash=trace=>digest(trace.map(a=>JSON.stringify(a)+'\n').join(''))

// The highest number of own turns played is only a tie-breaker when
// deciding where to branch. It never promotes a game or replaces a win.
export function anchor(root,prefix){
  assert.equal(prefix.length,3)
  if(root.win||root.score!==-.85)return -1
  let best=-1,turns=root.turns
  for(const [j,t] of prefix.entries()){
    if(t.parent!==-1||t.accepted||t.after.win||t.after.score!==root.score)return -1
    if(t.after.hash!==root.hash&&t.after.turns>turns){
      best=j
      turns=t.after.turns
    }
  }
  return best
}
export function divergence(a,b){
  let j=0
  while(j<a.length&&j<b.length&&JSON.stringify(a[j])===JSON.stringify(b[j]))j++
  return j
}
export function blockEarlier(nodes,at,split,tried){
  const blocked=new Set(tried)
  for(const [i,n] of nodes.entries()){
    if(i>at&&n.offset>split)continue
    for(const choice of n.options.keys())blocked.add(n.prefix+'/'+n.kind+'/'+choice)
  }
  return blocked
}

export function models(stage){
  assert.ok(stages.includes(stage))
  const before=load(stage-1,'summary')
  assert.equal(before.champion,0)
  assert.equal(before.planner.active,9)
  const champion=read(join(river,'config.json')).baseline
  const previous=load(stage-1,'model'),planner=load(9,'planner')
  assert.equal(digest(previous),before.hashes.model)
  assert.equal(digest(planner),load(9,'summary').hashes.proposal)
  assert.equal(digest(champion),read(join(river,'config.json')).origin)
  return {champion,previous,planner}
}
export function prefixOf({config,i,seat,rival,terrain,root,rootCost,trials}){
  return {config,i,seat,rival,terrain,root,rootCost,prefix:trials.slice(0,3)}
}
export function fork(input,pool){
  const {config,seat,root,rootCost,prefix,terrain}=input
  const parent=anchor(root,prefix)
  assert.ok(parent>=0)
  const game=open(config)
  try{
    const sim=session(game,input,pool)
    assert.equal(sim.terrain,terrain)
    const original=sim.run()
    assert.deepEqual(original.outcome,root)
    assert.deepEqual(original.cost,rootCost)
    assert.equal(traceHash(original.trace),root.hash)
    // Recreate the greedy random cursor and exclusions without replaying
    // either of the other two completed branches.
    const tried=new Set(),random=rng(['search',config.seed]),cost={actions:0}
    for(const [j,t] of prefix.entries()){
      const move=propose(original,tried,random,pool.planner,prefix.slice(0,j),j,allowance(original,4,cost))
      const n=original.nodes[t.at]
      assert.deepEqual([move.at,move.choice,move.kind,n.prefix,n.offset],[t.at,t.choice,t.kind,t.prefix,t.offset])
      tried.add(move.key+'/'+n.selected)
      tried.add(move.key+'/'+move.choice)
      cost.actions+=t.cost.actions
    }
    const old=prefix[parent],kept=sim.run(original,{at:old.at,choice:old.choice})
    assert.deepEqual(kept.outcome,old.after)
    assert.deepEqual(kept.cost,old.cost)
    assert.deepEqual(kept.trace.slice(old.offset),old.suffix)
    const split=divergence(original.trace,kept.trace)
    assert.ok(split>=old.offset)
    const blocked=blockEarlier(kept.nodes,old.at,split,tried)
    const move=propose(kept,blocked,random,pool.planner,prefix,3,allowance(original,4,cost))
    if(!move)return {parent,split,edit:null}
    const {at,choice,kind}=move,node=kept.nodes[at],{offset,round,prefix:key}=node
    assert.ok(offset>split&&at>old.at)
    assert.equal(key,traceHash(kept.trace.slice(0,offset)))
    const trial=sim.run(kept,move)
    assert.deepEqual(trial.trace.slice(0,offset),kept.trace.slice(0,offset))
    assert.equal(traceHash(trial.trace),trial.outcome.hash)
    assert.equal(trial.outcome.win,trial.outcome.winner===seat)
    const edit={at,choice,kind,round,offset,prefix:key,option:node.options[choice],
      natural:node.options[node.natural],replayFrom:node.origin.offset,cost:trial.cost,
      after:trial.outcome,suffix:trial.trace.slice(offset)}
    return {parent,split,edit}
  }finally{game.dispose()}
}
