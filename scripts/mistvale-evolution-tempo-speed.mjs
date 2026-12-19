// A live two-way fork, not a serializer for arbitrary policy closures.
// The two candidate factories must be deterministic, private, synchronous,
// and only depend on their own ctx and public views. Shared is the only
// supported adversary. Use on complete training games, never on blind data.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

const opponent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'

// The original driver already executed next() at the pivot. Hand its
// outstanding action to play exactly once. Keep its queue and turn limit.
export function resume(driver,pending,used){
  let first=true
  return {next(v){
    if(used++>=512)throw Error('Unbounded FFA turn')
    if(first){first=false;return pending}
    return driver.next(v)
  }}
}

export function forkPair(M,{row,pool},policy,starts,{guard=true}={}){
  assert.equal(row.split,'search')
  assert.equal(row.rival,'shared')
  assert.equal(digest(policy),opponent)
  assert.deepEqual(pool.champion,empty())
  assert.equal(starts.length,2)
  const {config,seat}=row
  assert.ok(config.seed>0&&config.seed<0x80000000&&config.races.length===config.sides)
  assert.ok(Number.isInteger(seat)&&seat>=0&&seat<config.sides)
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(terrain,row.terrain)
    const board=g.view
    g.view=()=>{const v=board();v.config.seed=0;return v}
    const sides=starts.map(()=>({trace:[],events:[],moves:[],replans:[],players:[]}))
    const [a,b]=sides
    const audit={offset:null,round:null,used:null,sharedCommands:0,rivalCommands:0,mirroredChoices:0}
    const opponents=[]
    let pivot
    const guarded=(start,fallback,k,observe)=>guard?checked(M,{fallback},start,e=>observe({...e,seat:k})):start
    for(const [j,s] of sides.entries()){
      const model={memory:{},weights:empty()},select=shared(policy)
      const fallback=(v,choose=select)=>adaptiveDriver(M,M.v1313Turn,v,model,choose)
      const ctx={memory:model.memory,select,fallback,notify:e=>s.events.push({offset:s.trace.length,...e})}
      const safety=selectPolicy({gate:true},select)
      s.players[seat]=guarded(starts[j](ctx,m=>s.moves.push(m)),v=>fallback(v,safety),seat,
        e=>s.replans.push({...e,offset:s.trace.length}))
    }
    for(let k=0;k<config.sides;k++)if(k!==seat){
      const models=[{memory:{},weights:empty()},null]
      opponents.push(models)
      const selectors=sides.map(()=>selectPolicy({gate:true},shared(policy)))
      // dispatch.previous and selectPolicy.decision are closure state.
      // Advance both on the *same* menu, rather than reinitializing either.
      const mirror=(...args)=>{
        const choice=selectors[0](...args)
        if(!pivot){
          assert.equal(selectors[1](...args),choice)
          audit.mirroredChoices++
        }
        return choice
      }
      for(const [j,s] of sides.entries()){
        const start=v=>adaptiveDriver(M,M.v1313Turn,v,models[j],j?selectors[1]:mirror)
        s.players[k]=guarded(start,start,k,e=>{
          s.replans.push({...e,offset:s.trace.length})
          if(!pivot)b.replans.push({...e,offset:b.trace.length})
        })
      }
    }
    const owner=a.players[seat]
    a.players[seat]=v=>{
      if(pivot)return owner(v)
      // Each active candidate retains its own selector, memory, staged
      // history, previous decisions and unconsumed actions across the fork.
      const other=g.view(),left=owner(v),right=b.players[seat](other)
      let used=0
      return {next(view){
        if(pivot)return left.next(view)
        const second=used?g.view():other
        const x=left.next(view),y=right.next(second)
        if(!isDeepStrictEqual(x,y)||JSON.stringify(x)!==JSON.stringify(y)){
          assert.equal(a.trace.length,b.trace.length)
          Object.assign(audit,{offset:a.trace.length,round:view.round,used})
          // The rivals are between turns. Their drivers are discarded
          // by play; only explicit V13 memory and selector state survive.
          for(const pair of opponents)pair[1]=structuredClone(pair[0])
          pivot={point:g.snapshot(),pending:resume(right,y,used)}
        }
        used++
        return x
      }}
    }
    const append=s=>(v,k,action)=>s.trace.push([k,v.round,action])
    const record=append(a)
    const resultA=play(g,a.players,undefined,(v,k,action)=>{
      record(v,k,action)
      if(!pivot){
        audit.sharedCommands++
        if(k!==seat)audit.rivalCommands++
        b.trace.push([k,v.round,action])
      }
    })
    let resultB
    if(!pivot)resultB=structuredClone(resultA)
    else{
      g.restore(pivot.point)
      assert.equal(g.side,seat)
      assert.equal(g.s.round,audit.round)
      assert.ok(g.s.units.some(u=>!u.side&&u.type==='leader'))
      const ownerB=b.players[seat]
      b.players[seat]=()=>{
        b.players[seat]=ownerB
        return pivot.pending
      }
      const recordB=append(b)
      resultB=play(g,b.players,undefined,(v,k,action)=>{
        // play may switch to remnant mid-turn. Earlier commands still
        // count toward the original bound after that driver switch.
        if(k===seat&&v.round===audit.round&&b.trace.length-audit.offset+audit.used>=512)
          throw Error('Unbounded FFA turn')
        recordB(v,k,action)
      })
      assert.equal(b.players[seat],ownerB)
    }
    // No mutable aliases between the returned records, including when
    // both arms emitted identical commands but logged different events.
    const finish=({trace,events,moves,replans},result)=>({terrain,combat,trace,events,moves,
      hash:traceHash(trace),result,...(replans.length?{replans}:{})})
    const base=finish(a,resultA),trial=finish(b,resultB)
    trial.trace=structuredClone(trial.trace)
    return {base,trial,audit}
  }finally{g.dispose()}
}
