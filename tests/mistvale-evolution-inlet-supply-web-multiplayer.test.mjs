import test from 'node:test'
import assert from 'node:assert/strict'
import {fixtures} from '../scripts/mistvale-evolution-inlet-supply-web-multiplayer.mjs'

test('multiplayer audit pins both foggy histories and requires a real purchase after a rampart move',async()=>{
  const {bundle,games}=await fixtures()
  assert.equal(bundle.receipt.promotion,false)
  assert.deepEqual(games.map(t=>[t.map.players,t.index,t.map.i,t.seat,t.map.config.fog,t.arm]),
    [[3,207,7459,0,'all','guild'],[4,210,7595,1,'partial','line']])
  for(const t of games){
    const [{offset,value}]=t.routing
    const actions=t.game.orders[t.seat].filter(o=>o.round===5&&['command/clear','command/conversion'].includes(o.stage))
    assert.equal(value.round,5)
    assert.deepEqual(value.offers[t.arm].orders,actions.map(o=>o.action))
    assert.equal(actions[0].action.kind,'move')
    for(const [j,o] of actions.entries()){
      assert.equal(o.offset,offset+j)
      assert.deepEqual(t.game.data.trace[o.offset],[t.seat,5,o.action])
    }
    const last=actions.at(-1).action
    if(t.arm==='guild')assert.deepEqual(last,{kind:'hireHero',hero:'redon'})
    else assert.deepEqual([last.kind,last.type],['recruit','thornbow'])
  }
})
