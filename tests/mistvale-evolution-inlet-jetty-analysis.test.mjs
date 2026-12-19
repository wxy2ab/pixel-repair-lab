import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {actions} from '../scripts/mistvale-evolution-inlet-jetty-actors.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {analyze,checkSeat,groups,reply,root,summarize,turns} from '../scripts/mistvale-evolution-inlet-jetty-analysis.mjs'

const eq=assert.deepEqual
function seat(i,s,winners,repeat=false){
  const result={j:0,b:0,i,seat:s,terrain:'terrain',players:2,combat:123,empty:true,
    links:{},results:{},traces:{},responses:{}}
  for(const k of actions){
    const duplicate=repeat&&k==='bait'?'screen':null
    result.links[k]=i+'-'+k
    const win=winners.includes(k)
    result.results[k]={win,hash:duplicate||k,winner:win?s:1-s,timeout:false,rounds:12,losses:0}
    result.responses[k]=reply(new Map(),new Map())
    if(k!=='base')result.traces[k]={duplicate,first:{offset:2},why:win?{fire:2}:{}}
  }
  return result
}
test('the page report refuses to count an incomplete terrain, even with all pilot seats',()=>{
  const plan={pilots:[[1,0],[2,1]],maps:[1,2,3].map(i=>({i,seats:[0,1]})),batches:[[1,2],[3]]}
  const rows=[seat(1,0,[]),seat(2,1,[]),seat(2,0,[]),seat(3,1,[])]
  const a=groups(plan,rows)
  eq(a.pilots.length,2)
  eq(a.pages.map(p=>[p.complete,p.maps,p.rows.length]),[[false,[2],2],[false,[],0]])
  const b=groups(plan,rows.concat(seat(1,1,[])))
  eq(b.pages.map(p=>p.complete),[true,false])
  assert.throws(()=>groups(plan,rows.concat(rows[0])))
})
test('opponents are matched on their own seat and round, ignoring prefix truncation',()=>{
  const t=xs=>turns(xs.map(([s,r,k])=>[s,r,{kind:k}]),1)
  const a=t([[1,1,'move'],[2,1,'move'],[2,1,'attack'],[0,2,'end'],[2,3,'end']])
  const b=t([[1,1,'attack'],[2,1,'move'],[0,2,'move'],[0,4,'end']])
  eq(reply(a,b),{common:2,changed:1,partial:1,first:2,onlyA:1,onlyB:1})
})
test('factorial interactions mean paired differences, duplicated victories count once in rescue',()=>{
  const rows=[seat(4,0,['staff-screen']),seat(4,1,['screen','bait'],true)]
  const s=summarize(rows)
  eq([s.seats,s.maps,s.rescued,s.crossDuplicates,s.uniqueNew],[2,1,2,1,15])
  eq(s.recovery[1].distinct,1)
  eq(s.recovery[1].winningPaths[0].arms,['screen','bait'])
  eq(s.cells.bait.used.fire,1)
  eq([s.cells.bait.used.bait,s.cells.screen.used.shield],[0,0])
  eq([s.interactions['staff-screen'].positive,s.interactions['staff-screen'].negative],[1,1])
  eq(s.interactions['staff-screen'].deltaPP,0)
  eq(s.interactions['stores-screen'].deltaPP,-50)
  eq(s.sameManeuver.screen.staffVsStores.gained,1)
  eq(s.interactions['staff-screen'].jointOnly,1)
  eq(summarize([]).interactions['staff-screen'].deltaPP,null)
})
test('changed rows, a stale seal, wrong seat or combat stream all fail closed',()=>{
  const a=seat(5,0,[]),plan={tasks:[{i:5,b:0,seat:0,empty:true}],maps:[{i:5,terrain:'terrain',players:2,config:{seed:123}}]}
  const seal={j:0,key:'key',hash:digest(a)}
  eq(checkSeat(plan,'key',0,a,seal),a)
  assert.throws(()=>checkSeat(plan,'key',0,{...a,empty:false},seal))
  assert.throws(()=>checkSeat(plan,'new',0,a,seal))
  for(const patch of [{seat:1},{combat:0},{terrain:'old'}]){
    const x={...a,...patch}
    assert.throws(()=>checkSeat(plan,'key',0,x,{...seal,hash:digest(x)}))
  }
})
const ready=Array.from({length:6},(_,i)=>existsSync(join(root,'done-'+i+'.json'))).every(Boolean)
test('pinned pilot 7996 has one winning path reached by two routes, without a lure or guard',
  {skip:!ready},()=>{
    const a=analyze(true)
    eq([a.pilot.done,a.pilot.stats.attempts,a.pilot.stats.uniqueNew,a.pilot.stats.rescued],[6,48,20,1])
    const [r]=a.pilot.stats.recovery
    eq([r.i,r.seat,r.distinct],[7996,1,1])
    eq(r.winningPaths[0].arms,['screen','bait'])
    eq(r.winningPaths[0].why,{screen:{aim:2,fire:2},bait:{aim:2,fire:2}})
    eq([r.winningPaths[0].first.round,r.winningPaths[0].rounds,r.winningPaths[0].losses],[6,7,0])
    eq(a.all,undefined)
  })
