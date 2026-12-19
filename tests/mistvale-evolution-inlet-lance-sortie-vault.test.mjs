import test from 'node:test'
import assert from 'node:assert/strict'
import {merge} from '../scripts/mistvale-evolution-inlet-lance-sortie-vault.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'

function example(winner,action){
  const trace=[[0,1,{kind:'end'}],[1,1,{kind:action}]]
  return {terrain:'original',combat:23,trace,hash:traceHash(trace),repairs:[],
    result:{commands:[1,1],winner,rounds:1,losses:[1,0],reason:'expedition'}}
}
const parent=example(0,'end'),branch=example(1,'attack')
const make=()=>({i:5,seat:1,arm:'guild',terrain:parent.terrain,b:terminal(parent,1),wins:[],frontier:[]})
test('the same line discovered by two jobs only credits one victory',()=>{
  const t=make()
  for(const kind of ['transfer','forward'])merge(t,parent,{kind,arm:'column'},branch)
  assert.deepEqual([t.wins.length,t.frontier.length,t.wins[0].sources.length,t.wins[0].diff.offset],[1,1,2,1])
})
test('a changed opponent prefix, seed, failed match or repaired action is rejected',()=>{
  const wrong=structuredClone(branch)
  wrong.trace[0][2].kind='move'
  wrong.hash=traceHash(wrong.trace)
  for(const r of [wrong,{...branch,combat:42},parent,{...branch,repairs:[true]}]){
    const t=make()
    assert.throws(()=>merge(t,parent,{arm:'column'},r))
    assert.equal(t.wins.length,0)
  }
})
