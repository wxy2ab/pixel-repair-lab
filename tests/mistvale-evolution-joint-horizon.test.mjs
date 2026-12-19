import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {admissible,choose,compare,inspect,outcome,summarize} from '../scripts/mistvale-evolution-joint-horizon.mjs'
import {tasks,unpack,dir} from '../scripts/mistvale-evolution-joint-games.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

test('selection preserves two distinct first interventions before filling spare slots',()=>{
  const items=[{id:2,first:1,score:9},{id:1,first:1,score:9},{id:3,first:3,score:1}]
  assert.deepEqual(choose(items,2),[1,3])
  assert.deepEqual(choose(items,3),[1,3,2])
  assert.deepEqual(choose(items.slice(0,2),2),[1,2])
})
test('arithmetic constraints on scores reject fractional changes to integer totals',()=>{
  const e={hp:[24,24,21],chief:[20,20,15],score:1.205,winner:null,out:false,
    assessment:{offense:2,danger:0,chiefHit:0,chiefRisk:0}}
  admissible(e,0,true,4)
  assert.throws(()=>admissible({...e,score:e.score+.001},0,true,4))
  assert.throws(()=>admissible({...e,chief:[25,20,15]},0,false,4))
  assert.throws(()=>admissible({...e,score:NaN},0,true,4))
  assert.throws(()=>admissible({...e,out:true,assessment:null,winner:1},0,true,4))
})
test('ranking handles simultaneous losses, timeout and second choice winning',()=>{
  const result={commands:[0,0,0],rounds:20,hp:[0,0,9],winner:2,losses:[2,1,3]}
  function end(outAt,more={}){
    return outcome({trace:[],hash:traceHash([]),result:{...result,outAt,...more}},0)
  }
  const early=end([6,8,null]),late=end([9,9,null]),second=end([9,8,null])
  const timeout=end([null,8,null],{reason:'timeout',winner:null})
  assert.equal(compare(early,late),'sameRank')
  assert.equal(compare(early,second),'secondRank')
  assert.equal(compare(timeout,second),'sameRank')
  assert.equal(compare(timeout,early),'firstRank')
  assert.equal(compare(early,end([null,8,10],{winner:0})),'secondWin')
})

const file=join(dir,'approach','f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b','summary.json')
test('archived paths distinguish a later change, a pruned arm and an observed default suffix',
  {skip:!existsSync(file)&&'Training archive unavailable'},()=>{
    const db=tasks('approach')
    const job=id=>db.jobs.find(t=>t.record.id===id)
    const a=job('1-94'),b=job('8-40'),c=job('1-119')
    const M=runtime(),restore=installKnownForts(M)
    try{
      const first=inspect(a,unpack(a),M),second=inspect(b,unpack(b))
      assert.ok(first.runs.commands>0)
      assert.equal(first.finished[0].first.layer.rank,5)
      assert.equal(first.finished[0].first.rank,1)
      assert.equal(first.pair,'firstWin')
      assert.equal(second.pair,'secondWin')
      assert.equal(second.finished[1].first.rank,3)
      assert.ok(second.finished[1].first.tiedBest)
      const arm=first.decisions.flatMap(t=>t.arms)
      assert.ok(arm.some(t=>!t.kept&&!t.descendants.length&&t.stopHere==null))
      assert.ok(arm.some(t=>t.kept&&t.descendants.length>0&&t.stopHere==null))
      assert.ok(arm.some(t=>t.base&&t.stopHere===first.control.id))
      assert.deepEqual(summarize([first,second]).pairs.terminal,{firstWin:1,secondWin:1})
      function reject(mutator){
        const archive=unpack(c)
        mutator(archive.value.graph)
        assert.throws(()=>inspect(c,archive))
      }
      reject(g=>g.layers.at(-1).selected.reverse())
      reject(g=>g.menus.flatMap(t=>t.arm).find(t=>t.duplicate!=null).duplicate=-1)
      reject(g=>g.edges[0].step.hash='0'.repeat(64))
      reject(g=>g.edges[0].score+=.001)
      reject(g=>g.counters.commands++)
    }finally{restore()}
  })
