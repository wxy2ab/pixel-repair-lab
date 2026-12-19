import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {completed,gated,owner,paths,sequence} from '../scripts/mistvale-evolution-inlet-sentinel.mjs'
import {report} from '../scripts/mistvale-evolution-campaign-stats.mjs'

test('unsealed development panels cannot access the score reader',()=>{
  const complete={writer:{state:'idle'},hasSummary:true,holes:[],completeRange:true,extra:0,missing:0}
  for(const edit of [{writer:{state:'active'}},{writer:{state:'stale-or-mismatch'}},{hasSummary:false},
    {holes:[14996]},{completeRange:false},{missing:1},{extra:1}])
    assert.equal(gated({...complete,...edit},()=>assert.fail('Score opened prematurely')),null)
  assert.equal(gated(complete,()=>42),42)
})
test('PID reuse, duplicate writers and gaps are distinct from normal progress',()=>{
  const procs=new Map([[10,'grid'],[11,'film'],[12,'film']])
  assert.equal(owner(10,'grid',procs).state,'active')
  assert.equal(owner(10,'resume',procs).state,'stale-or-mismatch')
  assert.equal(owner(11,'film',procs).state,'multiple')
  assert.equal(owner(null,'grid',procs).state,'no-lock')
  assert.equal(owner(null,'bourse',procs).state,'idle')
  assert.deepEqual(sequence(['batch-199.json','batch-197.json','batch-198.json.tmp','trainer.pid'],'batch'),
    {count:2,first:197,last:199,holes:[199]})
})
test('physical game budget collapses identical assignments and one shared baseline',()=>{
  const m={i:1,seats:[0,1,2,3],config:{victory:'eliminate',sides:4}}
  assert.equal(paths(m).length,9)
  assert.equal(paths({...m,config:{...m.config,townLimits:{actions:1}}}).length,5)
  assert.equal(paths({...m,arms:{base:'base',ray:'base',expanded:'foundry',alternate:'caravan'}}).length,9)
  assert.equal(paths({...m,arms:{base:'base',ray:'base',expanded:'base',alternate:'base'}}).length,1)
})
const sha=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
test('closed score reconstruction detects aggregate tampering, wrong shares and altered rows',()=>{
  const maps=Array.from({length:36},(_,i)=>({i,players:3,seats:[0,1,2],
    config:{sides:3,victory:'leaders',townLimits:{actions:1}}}))
  const plan={maps,names:['base','ray','grid']},key=sha(plan)
  const rows=maps.flatMap(m=>m.seats.map(seat=>{
    const {i,players}=m,base={win:seat===0,timeout:false,hash:'b'+i}
    return {i,players,seat,group:'leaders/limited/3',combat:i,
      links:{base:'b'+i,ray:'b'+i,grid:'g'+i+'/'+seat},
      results:{base,ray:base,grid:{win:seat===1,timeout:false,hash:'g'+i+'/'+seat}}}
  }))
  const summary={key,physicalGames:144,hash:sha(rows),...report(rows,plan.names)}
  const read=(_,k)=>k==='summary'?summary:{key,index:0,rows,summary:{hash:sha(rows)}}
  const run=()=>completed('',plan,{maps},[0],read)
  assert.equal(run().byPlayers[3].arms.grid.wins,36)
  summary.byPlayers[3].arms.grid.wins++
  assert.throws(run)
  summary.byPlayers[3].arms.grid.wins--
  rows[1].links.base='other'
  assert.throws(run)
  summary.hash=sha(rows)
  assert.throws(run)
})
