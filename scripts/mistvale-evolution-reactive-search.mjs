// Grow a policy on a bank of paired combat streams. A later branch can
// start from a previously added rule. No score-only promotions.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {withAdaptive} from './mistvale-evolution-adaptive-menu.mjs'
import {choose,controller,stateFor} from './mistvale-evolution-reactive-policy.mjs'
import {follows,propose} from './mistvale-evolution-reactive-grow.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const M=runtime()
function menusOf(path){
  return path.nodes.flatMap(({kind,options,selected,round,offset},at)=>kind.startsWith('edit-')?[{
    kind,plans:options.map(o=>({name:o.name,x:o.x,plan:o.action?{actions:o.action}:undefined})),
    choice:selected,round,offset,at
  }]:[])
}
function branch(proof,stream,policy,protectedPaths,count,initial){
  const {row,pool}=proof,game=open(row.config)
  try{
    game.s.rng=(game.s.rng+Math.imul(stream,0x9e3779b9))>>>0
    const board=game.view
    game.view=()=>{const v=board();v.config.seed=0;return v}
    const sim=session(game,row,pool)
    assert.equal(sim.terrain,row.terrain)
    return withAdaptive(()=>{
      const driver=M.v1313Turn
      M.v1313Turn=(v,m,...args)=>{
        if(!m?.decide)return driver(v,m,...args)
        // This memory is copied by the search kernel before each turn.
        const state=m.memory.reactive??=stateFor()
        return driver(v,{...m,decide(kind,plans,pick){
          if(!kind.startsWith('edit-'))return m.decide(kind,plans,pick)
          const expected=choose(policy,state,kind,plans,pick)
          const actual=m.decide(kind,plans,expected)
          if(actual!==expected)state.leaf=policy.rules.length+1
          return actual
        }},...args)
      }
      const path=sim.run(null),menus=menusOf(path)
      if(follows(policy,initial.menus))assert.equal(path.outcome.hash,initial.hash)
      const {outcome,cost,trace}=path,root={outcome,cost,trace},trials=[]
      if(outcome.win)return {stream,root,eligible:0,trials,won:true}
      const {eligible,picks}=propose(policy,protectedPaths,menus,count)
      for(const {index,rule,choice} of picks){
        const {at}=menus[index],{prefix,offset,origin,selected}=path.nodes[at]
        assert.notEqual(choice,selected)
        const next={...policy,rules:[...policy.rules,rule]}
        for(const previous of protectedPaths)assert.ok(follows(next,previous),'Regression on retained path')
        const trial=sim.run(path,{at,choice})
        assert.ok(follows(next,menusOf(trial)),'Guard did not reproduce the forced decision')
        trials.push({index,rule,choice,from:origin.offset,prefix,offset,suffix:trial.trace.slice(offset),
          outcome:trial.outcome,cost:trial.cost})
        if(trial.outcome.win)break
      }
      return {stream,root,eligible,trials,won:trials.at(-1)?.outcome.win??false}
    })
  }finally{game.dispose()}
}
const plain=game=>({win:game.win,hash:game.hash,trace:game.trace,timeout:game.result.reason==='timeout'})
export function fit(proof,data,streams,count,seed={steps:data.steps,rules:[]}){
  assert.ok(streams.length&&streams.every(s=>Number.isSafeInteger(s)&&s>0)&&new Set(streams).size===streams.length)
  assert.ok(Number.isSafeInteger(count)&&count>0)
  const policy=structuredClone(seed),rounds=[],protectedPaths=[data.menus]
  assert.ok(follows(policy,data.menus))
  // Protect *all* initial wins before searching the first failure.
  const initial=streams.map(s=>playRules(proof,s,controller(policy)))
  for(const game of initial)if(game.win)protectedPaths.push(game.menus)
  for(const [i,stream] of streams.entries()){
    const first=initial[i]
    if(first.win)continue
    const r=branch(proof,stream,policy,protectedPaths,count,first)
    if(r.won){
      const t=r.trials.at(-1)
      if(t)policy.rules.push(t.rule)
      const direct=playRules(proof,stream,controller(policy))
      assert.ok(direct.win)
      assert.equal(direct.hash,(t??r.root).outcome.hash,'Independent replay disagrees')
      protectedPaths.push(direct.menus)
    }
    rounds.push(r)
  }
  for(const path of protectedPaths)assert.ok(follows(policy,path))
  const final=streams.map((s,i)=>{
    const game=initial[i],r=rounds.find(t=>t.stream===s)
    if(!r)return {win:true,hash:game.hash,timeout:game.result.reason==='timeout'}
    if(r.won){
      const {outcome}=r.trials.at(-1)??r.root
      return {win:true,hash:outcome.hash,timeout:outcome.timeout}
    }
    if(follows(policy,game.menus))return {win:false,hash:game.hash,timeout:game.result.reason==='timeout'}
    return plain(playRules(proof,s,controller(policy)))
  })
  return {policy,initial:initial.map(plain),rounds,final}
}
export function inspect(record,data,seat,streams,count,seed={steps:data.steps,rules:[]}){
  const {policy,initial,rounds,final}=record
  assert.ok(follows(policy,data.menus))
  assert.deepEqual(policy.steps,seed.steps)
  assert.equal(initial.length,streams.length)
  assert.equal(final.length,streams.length)
  const rules=[...seed.rules]
  let j=0,actions=0,trials=0,kept=0,gained=0,eligible=0,wins=0
  for(const [i,s] of streams.entries()){
    const a=initial[i],b=final[i]
    assert.equal(a.hash,traceHash(a.trace))
    actions+=a.trace.length
    if(a.win){assert.ok(b.win&&b.hash===a.hash);kept++;continue}
    const r=rounds[j++]
    assert.equal(r.stream,s)
    assert.ok(r.trials.length<=count&&r.trials.length<=r.eligible)
    eligible+=r.eligible
    const root=r.root
    assert.equal(root.cost.actions,root.trace.length)
    assert.equal(traceHash(root.trace),root.outcome.hash)
    if(!rules.length)assert.equal(a.hash,root.outcome.hash)
    actions+=root.cost.actions
    let prev=root
    for(const t of r.trials){
      assert.ok(!prev.outcome.win)
      assert.ok(t.offset<=root.trace.length&&t.from>=0&&t.from<=t.offset)
      const prefix=root.trace.slice(0,t.offset)
      assert.equal(traceHash(prefix),t.prefix)
      assert.equal(traceHash(prefix.concat(t.suffix)),t.outcome.hash)
      assert.equal(t.cost.actions,t.offset-t.from+t.suffix.length)
      trials++
      actions+=t.cost.actions
      prev=t
    }
    assert.equal(prev.outcome.win,prev.outcome.winner===seat)
    assert.equal(r.won,prev.outcome.win)
    if(r.won){
      if(prev!==root)rules.push(prev.rule)
      assert.ok(b.win&&b.hash===prev.outcome.hash)
      actions+=root.trace.length+(prev===root?0:prev.suffix.length-(root.trace.length-prev.offset))
      wins++
    }else if(b.trace){
      assert.equal(traceHash(b.trace),b.hash)
      actions+=b.trace.length
    }else assert.ok(!b.win&&a.hash===b.hash)
    if(b.win)gained++
  }
  assert.equal(rounds.length,j)
  assert.deepEqual(policy.rules,rules)
  return {kept,gained,wins,trials,eligible,actions,added:rules.length-seed.rules.length,
    timeouts:final.filter(t=>t.timeout).length,initialTimeouts:initial.filter(t=>t.timeout).length}
}
