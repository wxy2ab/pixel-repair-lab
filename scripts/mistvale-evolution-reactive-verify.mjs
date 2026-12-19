// Single read-only check for the feedback experiment. Nothing is generated
// or repaired by this entry point. Use --replay for uncached game execution.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {sources} from './mistvale-evolution-reactive-source.mjs'
import {learn,plan} from './mistvale-evolution-reactive-fit.mjs'
import {auditFit} from './mistvale-evolution-reactive-audit.mjs'
import {testPolicies} from './mistvale-evolution-reactive-test.mjs'
import {merge} from './mistvale-evolution-reactive-merge.mjs'
import {repair} from './mistvale-evolution-reactive-public.mjs'
import {controlPanel} from './mistvale-evolution-reactive-control.mjs'
import {transfer} from './mistvale-evolution-reactive-transfer.mjs'

// Even with all archive hashes recomputed, the same commands on the same
// stream cannot constitute both a win and a loss. Any later rescue lacking
// a direct winning branch requires an independent replay.
export function checkOutcomes(record,streams,seat){
  let replayRequired=false
  for(const [i,s] of streams.entries()){
    const seen=new Map()
    function check(game){
      assert.equal(typeof game.win,'boolean')
      assert.equal(typeof game.timeout,'boolean')
      if(game.winner!==undefined)assert.equal(game.win,game.winner===seat)
      if(game.reason!==undefined)assert.equal(game.timeout,game.reason==='timeout')
      const state={win:game.win,timeout:game.timeout}
      if(seen.has(game.hash))assert.deepEqual(state,seen.get(game.hash),'Conflicting result for the same trajectory')
      seen.set(game.hash,state)
    }
    const r=record.rounds.find(t=>t.stream===s)
    check(record.initial[i])
    if(r){
      check(r.root.outcome)
      for(const t of r.trials)check(t.outcome)
    }
    if(!seen.has(record.final[i].hash))replayRequired=true
    check(record.final[i])
  }
  return replayRequired
}
export async function verifyAll({replay=false,threads=8}={}){
  const verify={verify:true}
  const panels=await sources(verify)
  const training=await learn(verify)
  const fit=plan(true)
  for(const t of fit.tasks){
    const {record,proof}=fit.result(t)
    if(checkOutcomes(record,fit.config.streams,proof.row.seat))replay=true
  }
  const audit=replay?await auditFit({threads}):undefined
  const {main,ablation}=await testPolicies(verify)
  const initial=await merge({...verify,until:8})
  const shared=await repair(verify)
  const {games}=await controlPanel(verify)
  const paired=await transfer(verify)
  return {maps:panels.maps,kept:training.kept,gained:training.gained,audit,
    heldOut:main.wins,growth:ablation.learnedVsRecipe,firstMerge:initial.accepted,
    shared:shared.accepted,controls:games.length,newMapNet:paired.net}
}
if(import.meta.main){
  const {values}=parseArgs({options:{replay:{type:'boolean'},threads:{type:'string',default:'8'}}})
  console.log(await verifyAll({...values,threads:Number(values.threads)}))
}
