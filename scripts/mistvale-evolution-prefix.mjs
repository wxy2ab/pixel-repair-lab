// Training only. The caller must load the verified search row and the frozen
// opponent pool from the same experiment. A root trace authenticates orders,
// not the weights which produced them. Never pass the trace to a player.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M,score} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import './mistvale-evolution-limit.mjs'

function validate(row,pool){
  const {config,seat,rival,trace}=row
  const {seed,sides,races}=config
  assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000,'Expected a training seed')
  if(row.seed!==undefined)assert.equal(row.seed,seed)
  if(row.split!==undefined)assert.equal(row.split,'search')
  assert.ok([2,3,4].includes(sides)&&Array.isArray(races)&&races.length===sides,'Invalid sides')
  const validSeat=k=>Number.isInteger(k)&&k>=0&&k<sides
  assert.ok(validSeat(seat),'Invalid candidate seat')
  if(rival==='champion'||rival==='previous'){
    const w=pool?.[rival]
    assert.ok(w?.schema===1&&w.heads&&typeof w.heads==='object'&&!Array.isArray(w.heads)&&
      Object.keys(w).every(k=>['schema','stage','heads'].includes(k))&&
      Object.entries(w.heads).every(([kind,h])=>['strategy','opening','assist'].includes(kind)&&
        Array.isArray(h?.trees)&&Number.isFinite(h.margin)),'Expected plain V13.13 opponent')
  }else assert.ok(['v1310','v1311','v1312'].includes(rival),'Unsupported opponent')
  assert.ok(Array.isArray(trace)&&trace.length,'Missing full training trace')
  const hash=createHash('sha256')
  for(const entry of trace){
    assert.ok(Array.isArray(entry)&&entry.length===3&&validSeat(entry[0])&&
      Number.isSafeInteger(entry[1])&&entry[1]>0&&typeof entry[2]?.kind==='string',
      'Invalid training trace entry')
    hash.update(JSON.stringify(entry)+'\n')
  }
  const expected=(row.root??row.outcome)?.hash
  assert.equal(hash.digest('hex'),expected,'Damaged training trace hash')
  return expected
}

export function replayMatch(row,pool,weights){
  const expected=validate(row,pool)
  const {i,config,seat,rival}=row
  const game=open(config)
  try{
    const s=game.view(),map=M.mapOf(s),terrain=digest(JSON.stringify(map.tiles))
    assert.equal(terrain,row.terrain,'Training terrain mismatch')
    const context=M.evolutionContext(s)
    const trace=[],hash=createHash('sha256')
    const stats={turns:0,attacks:0}
    let aligned=true,reused=0
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k===seat)return v=>M.v1313Turn(v,{memory,weights})
      return v=>{
        // These opponents update their persistent memory on turn creation.
        // A changed candidate order always precedes a fresh opponent turn.
        const driver=rival==='champion'||rival==='previous'
          ?M.v1313Turn(v,{memory,weights:pool[rival]})
          :M[rival+'Turn'](v,{...M[rival+'Model'],memory})
        if(!aligned)return driver
        return {next(live){
          const saved=row.trace[trace.length]
          assert.ok(saved&&saved[0]===k&&saved[1]===live.round,'Unexpected opponent turn in trace')
          reused++
          return structuredClone(saved[2])
        }}
      }
    })
    const result=play(game,players,(_,k)=>{if(k===seat)stats.turns++},(v,k,a)=>{
      const entry=[k,v.round,a],line=JSON.stringify(entry)
      // Includes remnant orders, which play() always computes itself.
      if(aligned){
        const saved=row.trace[trace.length]
        assert.ok(saved&&saved[0]===k&&saved[1]===v.round,'Unexpected turn in trace')
        if(JSON.stringify(saved)!==line)aligned=false
      }
      trace.push(entry)
      hash.update(line+'\n')
      if(k===seat&&M.v1311Strike(a))stats.attacks++
    })
    const outcome={win:result.winner===seat,timeout:result.reason==='timeout',
      score:score(result,seat,map.limit),...stats,rounds:result.rounds,winner:result.winner,
      reason:result.reason,hp:result.hp,losses:result.losses,hash:hash.digest('hex')}
    if(aligned)assert.equal(outcome.hash,expected,'Incomplete training trace replay')
    return {i,config,seat,rival,seed:config.seed,terrain,context,outcome,trace,result,reused}
  }finally{game.dispose()}
}
