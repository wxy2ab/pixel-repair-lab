// Read-only training source. Every task belongs to the original observer
// experiment. The protectedView series must be evaluated separately.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {home,mode,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {training} from './mistvale-evolution-tideline-bench.mjs'
import {boards} from './mistvale-evolution-inlet-sweep.mjs'
import {options} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {raid} from './mistvale-evolution-inlet-sweep-raid.mjs'

const ids={
  base:'8c3cb11a1c822c54cf141f36936b34decc29a3fb45cf6eedb85731d9d971d076',
  raid:'fb078fcd7fb2363b09c6c7fdcc82674f820dcd59963025e4d0450fd2e788ecd8',
  needle:'ba1628eba42f6380903e5cf00bdb579d4303e0a3c6a96b5828fa0abf86c2c24b'
}
const scripts={base:'tideline-base',raid:'inlet-sweep-raid',needle:'inlet-sweep'}
const hashes={
  base:'35ca174444c776ad35ba815cbb2141b0df7ecd93c6c0b63b00946decc453bba9',
  raid:'96fd4afcf7b77819afb13240cb0a251799f4e83e9c7e824c9334503613d0afbd',
  needle:'4d6e9a7a6bc8c26709316a605871f35071a738beaee5ee7ce611c119b010fd52'
}
const policy={raid,needle:options.needle}
function source(arm,engine){
  const key=ids[arm],dir=join(home,arm==='base'?'base':'compare',key)
  const plan=get(dir,'plan')
  const revision=version([...sources('mistvale-evolution-'+scripts[arm]+'.mjs')])
  assert.deepEqual([digest(plan),plan.revision,plan.split,plan.engine,plan.opponent],
    [key,revision,'search',engine,opponent])
  const rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([summary.key,digest(rows),summary.hash],[key,hashes[arm],hashes[arm]])
  if(arm==='base')return {key,dir,plan,rows}
  assert.deepEqual([plan.ref,plan.parameters,plan.options],[ids.base,{},arm==='raid'?{raid}:options])
  const games=get(dir,'games')
  assert.equal(digest(games),summary.links)
  assert.equal(games.length,rows.length*Object.keys(plan.options).length)
  return {key,dir,plan,rows,games}
}
function replaySource(M,arm,archive,map,seat){
  const {one,link,receipt}=verified(archive.dir,archive.key,map,seat,arm)
  const d=one.data
  assert.deepEqual([d.repairs,receipt.n,d.hash,receipt.hash],[[],d.trace.length,traceHash(d.trace),d.hash])
  if(M)assert.deepEqual(check(M,map,one,seat),receipt)
  return {one,link}
}
function collect(M){
  assert.equal(training,ids.base)
  assert.deepEqual(raid,{...options.needle,stop:6})
  assert.deepEqual([raid.start,raid.go,options.needle.stop],[5,6,12])
  const engine=environment(),control=source('base',engine)
  const tables={raid:source('raid',engine),needle:source('needle',engine)}
  const maps=boards()
  validate(maps,'search')
  assert.equal(maps.length,18)
  const seats=maps.flatMap(m=>m.seats.map(k=>[m.i,k]))
  assert.equal(seats.length,54)
  for(const {plan,rows} of Object.values(tables)){
    assert.deepEqual(plan.maps,maps)
    assert.deepEqual(rows.map(t=>[t.i,t.seat]),seats)
  }
  const tasks=[]
  for(const map of maps){
    assert.equal(mode(map),'eliminate-open')
    assert.deepEqual(map,control.plan.maps.find(t=>t.i===map.i))
    // One physical all-V13.12 game is shared by every seat on this map.
    const {one:base,link:baseline}=replaySource(M,'base',control,map,null)
    const common=control.rows.find(t=>t.i===map.i)
    const d=base.data
    assert.deepEqual([common.link,common.combat,common.actions,common.results],
      [baseline,d.combat,d.trace.length,map.seats.map(seat=>terminal(d,seat))])
    for(const seat of map.seats){
      const task={map,seat,base}
      const early=d.trace.filter(([,r])=>r<5)
      for(const [arm,archive] of Object.entries(tables)){
        const row=archive.rows[tasks.length]
        const {one,link}=replaySource(M,arm,archive,map,seat)
        const {trace,combat}=one.data,orders=one.orders[seat],result=terminal(one.data,seat)
        assert.deepEqual([row.links.base,row.results.base,row.links[arm],row.results[arm],combat],
          [baseline,common.results[seat],link,result,d.combat])
        const record=archive.games.filter(t=>t.i===map.i&&t.seat===seat&&t.arm===arm)
        assert.deepEqual(record,[{i:map.i,seat,arm,link,combat,result,interventions:orders.length}])
        assert.deepEqual(trace.filter(([,r])=>r<5),early)
        for(const {stage,offset,round,action} of orders){
          assert.equal(stage,'command/sweep')
          assert.ok(round>=policy[arm].start&&round<=policy[arm].stop)
          assert.deepEqual(trace[offset],[seat,round,action])
        }
        task[arm]=one
      }
      const opening=one=>one.data.trace.filter(([,r])=>r<=6)
      assert.deepEqual(opening(task.raid),opening(task.needle))
      tasks.push(task)
    }
  }
  const key=digest({schema:1,split:'search',observer:'cairn-public',engine,opponent,ids,hashes,seats})
  return {key,tasks}
}

// Verify the pinned archive, metadata, receipts, command hashes and paired
// openings synchronously. Native replays are kept out of the training loader.
export function history(){return collect(null)}

export function verifyHistory(){
  const M=native(),restore=installKnownForts(M)
  try{
    const {key,tasks}=collect(M)
    const base=[...new Set(tasks.map(t=>t.base))]
    const games=[...base,...tasks.flatMap(t=>[t.raid,t.needle])]
    assert.deepEqual([base.length,games.length],[18,126])
    return {key,maps:base.length,seats:tasks.length,games:games.length,
      commands:games.reduce((n,g)=>n+g.data.trace.length,0),repairs:0,
      observer:'cairn-public',split:'search',batches:[136,137,138]}
  }finally{restore()}
}
if(import.meta.main)console.log(JSON.stringify(verifyHistory()))
