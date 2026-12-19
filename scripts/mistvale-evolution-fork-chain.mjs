// Rebuild private controller memory from turn one. The archive is the
// parent of the final edit, so it already contains the earlier overrides.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'

export function continueFrom(M,{proof,base},chain){
  const {row:{config,seat,rival},pool}=proof
  assert.ok(Array.isArray(chain),'Expected a chain of decisions')
  terminal(base,seat)
  const last=chain.at(-1)
  let previous=-1
  for(const entry of chain){
    const {point:{offset,round,options,original},arm}=entry
    assert.ok(Number.isSafeInteger(offset)&&offset>previous&&offset<base.trace.length,
      'Expected strictly increasing offsets inside the parent trace')
    previous=offset
    assert.ok(Object.hasOwn(options,arm)&&Array.isArray(options[arm])&&options[arm].length,
      'Expected a nonempty arm')
    const expected=entry===last?original:options[arm][0]
    assert.deepEqual(base.trace[offset],[seat,round,expected],'Decision does not belong to this parent')
  }
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(combat,base.combat,'Wrong combat stream')
    assert.equal(terrain,base.terrain,'Wrong terrain')
    const view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[]
    let cursor=0,issued=0
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      const start=v=>adaptiveDriver(M,M.v1313Turn,v,model,()=>0)
      return v=>{
        let driver=start(v),orders
        function nextOrder(live){
          const pending=orders?.[issued]
          if(pending&&(pending.kind!=='move'||allowed(M,live,pending)))return pending
          // A move can become illegal after the preceding move. Abandon
          // the rest of that group, with the same partial count as rollout.
          orders=null
          driver??=start(live)
          return driver.next(live)
        }
        return {next(live=v){
          const edit=chain[cursor]
          let a=nextOrder(live)
          if(edit&&edit.point.offset===trace.length){
            const {point,arm}=edit
            assert.equal(live.round,point.round)
            assert.equal(live.gold[0],point.context.gold,'Changed treasury before edit')
            // A later edit may fall *inside* a previously issued group.
            // Compare against its next pending action before discarding it.
            assert.deepEqual(a,point.original,'Original decision changed')
            driver=null
            orders=point.options[arm]
            issued=0
            cursor++
            a=nextOrder(live)
            assert.ok(orders,'First order of the edit is unavailable')
          }
          if(orders)issued++
          return a
        }}
      }
    })
    const prefix=last?.point.offset??base.trace.length
    const result=play(game,players,undefined,(v,k,a)=>{
      const step=[k,v.round,a]
      // Match the JSON representation used by traceHash and the archive,
      // including the omission of optional undefined action fields.
      if(trace.length<prefix)assert.equal(JSON.stringify(step),JSON.stringify(base.trace[trace.length]),
        'Parent prefix changed at offset '+trace.length)
      trace.push(step)
    })
    assert.equal(cursor,chain.length,'Not all edits were reached')
    const data={combat,terrain,trace,hash:traceHash(trace),result,issued}
    if(last)validate(base,seat,last.point,last.arm,data)
    else{
      terminal(data,seat)
      assert.equal(data.hash,base.hash,'Control replay changed')
      assert.deepEqual(result,base.result,'Control result changed')
    }
    return data
  }finally{game.dispose()}
}
