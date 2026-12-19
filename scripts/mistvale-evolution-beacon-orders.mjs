import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {home as original,control,inspect} from './mistvale-evolution-beacon-control.mjs'
const sharedKey='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
export const protocol=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  '../games/mistvale/tactics.js',...['beacon-control','adaptive-driver','campaign-gate','reactive-format',
    'known-forts','pressure-hold'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const home=join(original,'orders',protocol)

// Validate at the boundary between a planner's modified movement budget
// and the unmodified public position. Never substitute an early end, feed
// in a later frame, or grant an extra command. The same test applies to
// every seat. This function has no external dependencies for offline use.
export function checked(M,ctx,start,observe=()=>{}){
  function legal(v,a){
    if(a?.kind!=='order')return true
    const pool=v.commands?.[v.side],price=M.commandTypes[a.order]?.cost
    return !!pool&&!pool.used&&pool.points>=price&&M.recipients(v,a.id,a.order).length>0
  }
  return live=>{
    let driver=start(live)
    return {next(v=live){
      const prior=driver.next(v)
      if(legal(v,prior))return prior
      driver=ctx.fallback(v)
      const action=driver.next(v)
      if(!action||!legal(v,action))throw Error('Invalid replacement order')
      observe({round:v.round,prior,action})
      return action
    }}
  }
}

export function match(M,{row,pool},policy,start){
  assert.equal(row.split,'dev')
  assert.equal(row.rival,'shared')
  assert.equal(digest(policy),sharedKey)
  assert.deepEqual(pool.champion,empty())
  const {config,seat}=row,g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],replans=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={},model={memory,weights:empty()},primary=shared(policy)
      const select=k===seat?primary:selectPolicy({gate:true},primary)
      const fallback=(v,decide=select)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      const ctx={fallback,memory,select,notify:e=>events.push({...e,offset:trace.length})}
      const driver=k===seat?start(ctx):v=>fallback(v)
      return checked(M,{fallback:k===seat?control(ctx):v=>fallback(v)},driver,
        event=>replans.push({...event,offset:trace.length,seat:k}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,hash:traceHash(trace),result,...(replans.length?{replans}:{})}
  }finally{g.dispose()}
}

// Replay every original command against the real game, without asking
// any controller for a decision. In addition check each order with the
// exact policy wrapper on the active player's unmodified private view.
export function replay(M,proof,data){
  inspect(proof,data)
  const g=open(proof.row.config)
  const dead=()=>{throw Error('Inactive guard changed an archived order')}
  let orders=0,repairs=0,orphan=false,priorTurn
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    const changes=new Map((data.replans??[]).map(t=>[t.offset,t]))
    for(const [j,[seat,round,a]] of data.trace.entries()){
      assert.ok(g.s.phase==='playing'&&seat===g.side&&round===g.s.round)
      const turn=seat+'/'+round,absent=!g.s.units.some(u=>!u.side&&u.type==='leader')
      if(absent&&(turn!==priorTurn||!orphan))g.remnantTurns[seat]++
      orphan=absent;priorTurn=turn
      const c=changes.get(j)
      if(a.kind==='order'||c){
        const v=g.view()
        v.config.seed=0
        const test=checked(M,{fallback:dead},()=>({next:()=>a}),dead)
        assert.deepEqual(test(v).next(v),a)
        if(a.kind==='order')orders++
        if(c){
          assert.deepEqual([c.seat,c.round,c.action],[seat,round,a])
          const calls=[]
          const reject=checked(M,{fallback:()=>({next:()=>a})},()=>({next:()=>c.prior}),e=>calls.push(e))
          assert.deepEqual(reject(v).next(v),a)
          assert.deepEqual(calls,[{round,prior:c.prior,action:a}])
          repairs++
        }
      }
      assert.ok(g.act(a))
    }
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
    assert.equal(repairs,data.replans?.length??0)
    return {orders,repairs,n:data.trace.length}
  }finally{g.dispose()}
}
