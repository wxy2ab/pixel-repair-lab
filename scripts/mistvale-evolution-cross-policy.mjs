// Combine two previously unsuccessful, independently tested decisions.
// The scheduler may use the history. The player may only see a public
// recruitment rule and the first matching event after recruitment.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {sortieFrame} from './mistvale-evolution-sortie-rules.mjs'
import {timedOrders} from './mistvale-evolution-residual-policy.mjs'
import {withRecruit} from './mistvale-evolution-recruit-menu.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

export function combinations(drafts,orders,frames){
  const pairs=[]
  for(const [d,draft] of drafts.entries()){
    const name=draft.edit.a.name
    for(const [o,order] of orders.entries()){
      const {event,round,duration,mode}=order.t
      const first=frames.find(f=>f.round>draft.edit.round&&f.frame?.events[event])
      if(!first||first.round!==round||first.frame.events[event]!==mode)continue
      assert.ok(!draft.outcome.win&&!order.outcome.win)
      pairs.push({d,o,rule:{name,event,duration}})
    }
  }
  return pairs
}

// Each observed outcome contributes equally to the two component estimates.
// The first estimate is its single-intervention control. Penalize repeated
// combinations of the same components and prioritize actual engagement.
export function nextPair(pairs,drafts,orders,history){
  const value=t=>Math.log1p(t.turns)+.25*Math.log1p(t.attacks)
  function score(axis,index,items){
    const seen=history.filter(t=>t.pair[axis]===index)
    const total=seen.reduce((s,t)=>s+value(t.outcome),value(items[index].outcome))
    return total/(seen.length+1)+Math.sqrt(2*Math.log(history.length+2)/(seen.length+1))
  }
  const available=pairs.filter(p=>!history.some(t=>t.pair.d===p.d&&
    (t.pair.o===p.o||(t.edits.length===1&&t.pair.rule.event===p.rule.event))))
  const rate=p=>score('d',p.d,drafts)+score('o',p.o,orders)
  return available.sort((a,b)=>rate(b)-rate(a))[0]
}
function execute(row,pool,rule){
  const game=open(row.config),edits=[]
  try{
    const sim=session(game,row,pool)
    assert.equal(sim.terrain,row.terrain)
    const controller=M.v1313Turn
    let index=0
    M.v1313Turn=(live,model,...args)=>{
      if(!model?.decide)return controller(live,model,...args)
      const mode=edits.length===1?sortieFrame(M,live)?.events[rule.event]:null
      return controller(live,{...model,decide(kind,options,natural){
        const at=index++,pick=model.decide(kind,options,natural)
        const target=kind==='draft'&&!edits.length?rule.name:kind==='order'&&edits.length===1?mode:null
        if(!target)return pick
        const choice=options.findIndex(t=>t.name===target)
        assert.ok(choice>0)
        edits.push({at,kind,choice,round:live.round})
        return choice
      }},...args)
    }
    const {trace,outcome,cost}=sim.run(null)
    return {trace,outcome,cost,edits}
  }finally{game.dispose()}
}
export function crossReplay(row,pool,t){
  return timedOrders(t.pair.rule.duration,()=>withRecruit(()=>confirm(row,pool,t.edits,t.outcome)))
}
export function cross(row,pool,pair){
  const result=timedOrders(pair.rule.duration,()=>withRecruit(()=>execute(row,pool,pair.rule)))
  const t={pair,...result}
  if(result.outcome.win)t.points=crossReplay(row,pool,t).points
  return t
}
export function check(row,t,draft){
  const {trace,cost,edits,outcome,pair}=t
  assert.equal(trace.length,cost.actions)
  assert.equal(traceHash(trace),outcome.hash)
  assert.equal(outcome.win,outcome.winner===row.seat)
  assert.equal(edits[0].kind,'draft')
  assert.equal(pair.rule.name,draft.edit.a.name)
  assert.equal(edits[0].round,draft.edit.round)
  assert.equal(edits[0].choice,draft.edit.choice)
  const afterDraft=row.trace.slice(0,draft.edit.offset).concat(draft.suffix)
  if(edits.length===1){
    assert.deepEqual(outcome,draft.outcome)
    assert.deepEqual(trace,afterDraft)
  }else{
    assert.equal(edits.length,2)
    const {round,kind}=edits[1]
    assert.equal(kind,'order')
    assert.ok(round>edits[0].round)
    const n=afterDraft.findIndex(([k,r])=>row.seat===k&&r===round)
    assert.ok(n>draft.edit.offset)
    assert.deepEqual(trace.slice(0,n),afterDraft.slice(0,n))
    assert.deepEqual(trace[n].slice(0,2),[row.seat,round])
  }
  if(outcome.win){
    assert.equal(t.points.length,2)
    assert.equal(t.points[0].a.name,pair.rule.name)
    assert.equal(t.points[1].a.name,pair.rule.event==='rush'?'rush':'rally')
  }
}
