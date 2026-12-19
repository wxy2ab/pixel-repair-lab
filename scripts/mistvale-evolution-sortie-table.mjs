// A one-shot rule is identical to the incumbent until its first trigger.
// Simulate one suffix per distinct (decision,mode), even when many policies
// choose it. Never use the later result to decide *whether* a rule fires.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {withOrders} from './mistvale-evolution-openings.mjs'
import {sortieFrame,choiceAt,triggers} from './mistvale-evolution-sortie-rules.mjs'

export function compile(frames,names=triggers){
  const indices={},steps=[]
  for(const name of names){
    const f=frames.find(t=>t.frame.events[name])
    if(!f){indices[name]=-1;continue}
    const mode=f.frame.events[name]
    let i=steps.findIndex(t=>t.at===f.at&&t.mode===mode)
    if(i<0){
      i=steps.length
      steps.push({at:f.at,round:f.round,mode})
    }
    indices[name]=i
  }
  return {indices,steps}
}
export function collectSorties(row,pool,names=triggers){
  assert.ok(Number.isSafeInteger(row.config.seed)&&row.config.seed>0&&row.config.seed<0x80000000)
  assert.ok(row.split===undefined||row.split==='search')
  const game=open(row.config)
  try{
    const sim=session(game,row,pool),frames=[]
    assert.equal(sim.terrain,row.terrain)
    return withOrders(()=>{
      const controller=M.v1313Turn
      let scanning=true,decisions=0
      M.v1313Turn=(live,model,...args)=>{
        if(!scanning||!model?.decide)return controller(live,model,...args)
        const frame=sortieFrame(M,live),at=decisions
        const driver=controller(live,{...model,decide(kind,plans,pick){
          decisions++
          return model.decide(kind,plans,pick)
        }},...args)
        frames.push({at,round:live.round,frame})
        return driver
      }
      const baseline=sim.run(null)
      scanning=false
      assert.deepEqual(baseline.outcome,row.root)
      assert.equal(traceHash(baseline.trace),row.root.hash)
      assert.equal(baseline.cost.actions,row.rootCost.actions)
      assert.equal(decisions,baseline.nodes.length)
      const flags=frames[0].frame.flags
      for(const t of frames)assert.deepEqual(t.frame.flags,flags,'Rule partition changed mid-match')
      const {indices,steps}=compile(frames,names)
      const attempts=steps.map(({at,round,mode})=>{
        const n=baseline.nodes[at]
        assert.equal(n.kind,'order')
        assert.equal(n.round,round)
        const choice=n.options.findIndex(t=>t.name===mode)
        assert.ok(choice>0)
        const {trace,outcome,cost}=sim.run(baseline,{at,choice})
        assert.equal(traceHash(trace),outcome.hash)
        assert.equal(n.offset,n.origin.offset)
        assert.equal(trace.length-n.offset,cost.actions)
        return {at,round,mode,choice,cost,outcome,offset:n.offset,prefix:n.prefix,suffix:trace.slice(n.offset)}
      })
      return {i:row.i,seed:row.config.seed,seat:row.seat,sides:row.config.sides,rival:row.rival,
        baseline:row.root,flags,frames,indices,attempts}
    })
  }finally{game.dispose()}
}

export function inspectTable(row,t,names=triggers){
  assert.equal(t.i,row.i)
  assert.equal(t.seed,row.config.seed)
  assert.equal(t.sides,row.config.sides)
  assert.equal(t.seat,row.seat)
  assert.equal(t.rival,row.rival)
  assert.deepEqual(t.baseline,row.root)
  const {indices,steps}=compile(t.frames,names)
  assert.deepEqual(t.indices,indices)
  assert.equal(t.attempts.length,steps.length)
  for(const [i,f] of t.frames.entries()){
    assert.deepEqual(f.frame.flags,t.flags)
    assert.ok(!i||f.round>t.frames[i-1].round)
  }
  for(const [i,a] of t.attempts.entries()){
    const {at,round,mode}=steps[i]
    assert.deepEqual({at:a.at,round:a.round,mode:a.mode},{at,round,mode})
    assert.equal(a.offset,row.trace.findIndex(([k,r])=>k===t.seat&&r===round))
    const prefix=row.trace.slice(0,a.offset)
    assert.equal(traceHash(prefix),a.prefix)
    assert.equal(traceHash(prefix.concat(a.suffix)),a.outcome.hash)
    assert.equal(a.cost.actions,a.suffix.length)
    assert.equal(a.outcome.win,a.outcome.winner===t.seat)
    assert.equal(a.outcome.timeout,a.outcome.reason==='timeout')
  }
}

export function project(t,p){
  const name=t.flags[p.split]?p.yes:p.no
  if(!name)return t.baseline
  assert.ok(Object.hasOwn(t.indices,name),'Missing trigger observation')
  const f=t.frames.find(f=>choiceAt(f.frame,p))
  const i=t.indices[name]
  if(!f){assert.equal(i,-1);return t.baseline}
  assert.equal(t.attempts[i].at,f.at)
  assert.equal(t.attempts[i].mode,choiceAt(f.frame,p))
  return t.attempts[i].outcome
}
