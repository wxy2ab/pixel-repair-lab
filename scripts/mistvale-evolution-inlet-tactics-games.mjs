// No development results are read. Training order fixes every seat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {fixtures as legacy} from './mistvale-evolution-inlet-port-games.mjs'
import {home as root} from './mistvale-evolution-tideline-base.mjs'
const archive='99ee0e68314867d54c97b7e897d4a8904848f604508d4b401a193b817615c948'
const base='459b7499dc0b229f773a58d4c3db9cefe26cc634e2bda7ccd3d7f0a89ed4defe'
export function fixtures(artifact,full=false){
  const dir=join(root,'compare',archive),baseline=join(root,'base',base)
  const plan=get(dir,'plan'),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual([digest(plan),plan.split,plan.ref,summary.key,digest(rows),plan.maps.length,rows.length],
    [archive,'search',base,archive,summary.hash,36,108])
  assert.deepEqual(plan.options,{raid:artifact.weights.raid})
  assert.equal(digest(get(baseline,'plan')),base)
  const games=[],seen=new Set()
  for(const map of plan.maps){
    const {players,index,i,config}=map
    assert.ok(index>=139&&index<=144&&config.seed<0x80000000&&!config.townLimits?.actions&&config.victory==='eliminate')
    const raid=players===4
    for(const seat of map.seats){
      // Chromium covers the first seat per fog plus two fallback seat counts.
      const stratum=raid?config.fog:players
      if(seen.has(stratum)&&(!full||!raid))continue
      seen.add(stratum)
      const key=raid?archive:base,arm=raid?'raid':'base'
      const {one:game,link,receipt}=verified(raid?dir:baseline,key,map,raid?seat:null,arm)
      const t=rows.find(t=>t.i===i&&t.seat===seat)
      assert.deepEqual([link,game.data.hash,game.data.repairs],[t.links[arm],t.results[arm].hash,[]])
      assert.equal(receipt.hash,game.data.hash)
      if(raid)assert.ok(game.orders[seat].every(e=>e.stage==='command/sweep'&&[5,6].includes(e.round)))
      games.push({map,index,seat,arm,gate:null,key,link,game})
    }
  }
  assert.equal(games.length,full?50:5)
  const old=legacy(artifact)
  for(const arm of ['chase','wheel','prior']){
    const g=old.games.find(t=>t.arm===arm&&(arm!=='prior'||t.map.players===2))
    assert.ok(g)
    games.push(g)
  }
  return {key:digest([archive,summary.hash,old.key]),games}
}
