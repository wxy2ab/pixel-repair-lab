// Independent confirmation. Only the final policy sees the live menus.
// Recorded commands are used strictly after a fresh game has ended.
import assert from 'node:assert/strict'
import {playRules} from './mistvale-evolution-reactive-play.mjs'

export function audit(proof,data,record,controller){
  let wins=0,actions=0
  const seen=new Set()
  function replay(stream,expected,outcome){
    assert.ok(!seen.has(stream),'Duplicate winning stream '+stream)
    seen.add(stream)
    const decide=controller(record.policy)
    assert.equal(typeof decide,'function')
    const actual=playRules(proof,stream,decide)
    assert.ok(actual.win&&actual.result.winner===proof.row.seat,'Policy did not win stream '+stream)
    assert.equal(actual.trace.length,expected.length,'Trace length mismatch on stream '+stream)
    // Match the JSON archive representation, including omitted optional keys.
    for(let i=0;i<expected.length;i++)
      assert.equal(JSON.stringify(actual.trace[i]),JSON.stringify(expected[i]),
        'Command mismatch on stream '+stream+' at offset '+i)
    if(outcome?.hash!==undefined)assert.equal(actual.hash,outcome.hash,'Trace hash mismatch on stream '+stream)
    if(outcome?.winner!==undefined)assert.equal(actual.result.winner,outcome.winner)
    wins++
    actions+=actual.trace.length
  }
  replay(0,data.trace,proof.outcome)
  for(const {stream,won,root,trials} of record.rounds){
    if(!won)continue
    if(root.outcome.win){
      replay(stream,root.trace,root.outcome)
      continue
    }
    const last=trials.at(-1)
    assert.ok(last?.outcome.win,'Missing winning suffix on stream '+stream)
    assert.ok(Number.isSafeInteger(last.offset)&&last.offset>=0&&last.offset<=root.trace.length&&
      Array.isArray(last.suffix),'Invalid suffix on stream '+stream)
    replay(stream,root.trace.slice(0,last.offset).concat(last.suffix),last.outcome)
  }
  return {wins,actions}
}
