// Training-only control trajectories. Bind the original control book, not
// a support experiment (which need not exist) or its treatment revision.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {M,schedule} from './mistvale-v13-auto-search.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {prepare} from './mistvale-evolution-routing-support.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

const label=({i,seat})=>i+'-'+seat
export function source(group='7',{worker=false}={}){
  assert.ok(typeof group==='string'&&/^(7|search-(0|[1-9][0-9]*))$/.test(group),'Expected a training group')
  const river=group==='7'
  const source=prepare(river?'river':'search',river?7:Number(group.slice(7)),true,worker)
  const {control,archive,stream}=source.config
  assert.equal(stream,0)
  // The river manifest has an origin digest, but no seat. Recover all
  // assignments from its frozen schedule without loading every trajectory
  // a second time on each worker. Recheck against the signed row on load.
  const jobs=river?schedule(read(join(root,'training/mistvale/evolution/river/config.json')),
    7+8192,'search'):source.tasks
  assert.equal(jobs.length,river?128:108)
  const bySeat=new Map()
  const tasks=jobs.map((job,k)=>{
    const {i,seat}=job,players=river?job.config.races.length:job.players
    assert.equal(i,source.tasks[k].i)
    assert.ok([2,3,4].includes(players)&&Number.isSafeInteger(seat)&&seat>=0&&seat<players)
    const task={i,players,seat}
    bySeat.set(label(task),{task,original:source.tasks[k]})
    return task
  })
  assert.equal(bySeat.size,tasks.length)
  const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-known-forts.mjs'])
  const key=digest({group,revision,control,archive,stream,tasks})
  function load(task){
    const item=bySeat.get(label(task))
    assert.deepEqual(task,item?.task,'Assignment outside frozen training book')
    const {proof,base}=source.original(item.original),{row}=proof
    assert.deepEqual(task,{i:row.i,players:row.config.races.length,seat:row.seat})
    assert.ok(row.split===undefined||row.split==='search')
    assert.equal(base.terrain,row.terrain)
    assert.equal(base.win,base.result.winner===row.seat)
    assert.equal(base.hash,traceHash(base.trace))
    assert.ok(base.menus.every(m=>m.choice===0))
    return {proof,base}
  }
  return {key,tasks:structuredClone(tasks),load}
}

// This replay restores the game world, never a driver's memory or orders.
// For an actual branch recreate every policy from turn one, verify its
// prefix against base.trace, then replan after the single replacement.
// The visitor receives a public view before each selected own command.
// 'turn' also selects the first command of each own turn, once even if
// the same command is explicitly selected by kind.
export function scan({proof:{row},base},visit,kinds=['recruit']){
  assert.ok(visit===undefined||typeof visit==='function')
  assert.ok(Array.isArray(kinds)&&kinds.every(k=>typeof k==='string'&&k.length))
  const selected=new Set(kinds)
  assert.equal(base.hash,traceHash(base.trace),'Changed control commands')
  assert.equal(base.terrain,row.terrain)
  assert.equal(base.win,base.result.winner===row.seat)
  const game=open(row.config)
  const uninstall=installKnownForts(M)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    assert.equal(combat,base.combat,'Wrong combat stream')
    assert.equal(digest(M.mapOf(game.view()).tiles),base.terrain,'Wrong terrain')
    let hits=0,remnant=false,first=true
    for(const [offset,[actor,round,action]] of base.trace.entries()){
      assert.equal(game.s.phase,'playing','Commands after terminal position')
      assert.equal(game.side,actor,'Changed physical seat at '+offset)
      assert.equal(game.s.round,round,'Changed round at '+offset)
      // play() counts one remnant turn when a leaderless army takes
      // over, including the case where the lord falls mid-turn. Never
      // ask its fallback controller for a move during a trace replay.
      if(!remnant&&!game.s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        game.remnantTurns[actor]++
      }
      if(actor===row.seat&&(selected.has(action.kind)||first&&selected.has('turn'))){
        hits++
        if(visit){
          const view=game.view()
          view.config.seed=0
          const answer=visit({offset,round,action:structuredClone(action),view,first})
          assert.ok(!answer?.then,'A scan visitor must be synchronous')
        }
      }
      game.act(action)
      first=action.kind==='end'||game.side!==actor
      if(first)remnant=false
    }
    assert.notEqual(game.s.phase,'playing','Incomplete control trace')
    assert.deepEqual(game.result(),base.result,'Different terminal position')
    return hits
  }finally{
    uninstall()
    game.dispose()
  }
}
