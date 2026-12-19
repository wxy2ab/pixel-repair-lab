// Pure post-game checks. Each projected control comes from the unique
// all-shared game on its map. The replacement games are separate runs.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {inspect,indices} from './mistvale-evolution-guardrail-games.mjs'

export function pair(proof,control,trial){
  const {i,seat,terrain,config}=proof.row
  const shared=inspect(proof,control),pressure=inspect(proof,trial)
  assert.deepEqual(control.events,[])
  assert.equal(trial.combat,control.combat,'Different initial combat stream')
  const first=trial.events[0]
  let change=null
  if(!first){
    assert.equal(shared.hash,pressure.hash,'Command differences without intervention')
    assert.deepEqual(control.trace,trial.trace)
    assert.deepEqual(control.result,trial.result)
  }else{
    assert.equal(trial.events.length,1,'At most one replacement per game')
    assert.equal(first.stage,'pressure')
    assert.equal(first.opening,true)
    const {round,offset,action}=first
    const original=control.trace[offset]
    assert.ok(original)
    assert.deepEqual(original.slice(0,2),[seat,round])
    assert.deepEqual(original[2],first.original)
    assert.equal(first.original.kind,'move')
    assert.equal(action.kind,'move')
    assert.equal(action.id,first.original.id)
    const cell=a=>[a.x,a.y,a.z??0]
    assert.notDeepEqual(cell(first.original),cell(action))
    assert.notEqual(shared.hash,pressure.hash)
    const prefix=traceHash(control.trace.slice(0,offset))
    assert.equal(traceHash(trial.trace.slice(0,offset)),prefix,'Changed before first pressure order')
    change={round,offset,prefix,original:original[2],action}
  }
  return {i,seat,terrain,players:config.races.length,combat:control.combat,
    count:trial.events.length,change,results:{shared,pressure}}
}

export function audit(rows,blocks=indices){
  assert.ok(blocks.length>0&&new Set(blocks).size===blocks.length&&blocks.every(i=>indices.includes(i)))
  const maps=Map.groupBy(rows,r=>r.i)
  assert.equal(rows.length,108*blocks.length)
  assert.equal(maps.size,36*blocks.length)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,maps.size)
  assert.equal(new Set(rows.map(t=>t.link)).size,rows.length)
  for(const [i,group] of maps){
    const a=group[0]
    assert.ok(blocks.includes(Math.floor(i/36)))
    assert.equal(a.players,2+i%3)
    assert.equal(group.length,a.players)
    assert.ok(group.every(t=>t.terrain===a.terrain&&t.combat===a.combat&&
      t.controlLink===a.controlLink&&t.results.shared.hash===a.results.shared.hash))
    assert.ok(group.filter(t=>t.results.shared.win).length<=1)
  }
  const result=report(rows,['shared','pressure'])
  for(const n of [2,3,4])assert.equal(result.byPlayers[n].maps,12*blocks.length)
  const changed=rows.filter(t=>t.change)
  assert.equal(result.all.pairs.pressureVsShared.changed,changed.length)
  const ids=f=>changed.filter(t=>f(t.results)).map(t=>t.i+'/'+t.seat)
  return {hash:digest(rows),controls:maps.size,trials:rows.length,
    moves:rows.reduce((n,t)=>n+t.count,0),changed:changed.length,unchanged:rows.length-changed.length,
    mapsChanged:new Set(changed.map(r=>r.i)).size,
    gained:ids(t=>t.pressure.win&&!t.shared.win),lost:ids(t=>!t.pressure.win&&t.shared.win),result}
}
